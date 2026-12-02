#!/usr/bin/env python3
"""Local-only API integration check; starts and stops its own Rust server."""
import argparse
import copy
import json
from pathlib import Path
import socket
import subprocess
import time
import urllib.error
import urllib.request


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--binary',type=Path,default=Path(__file__).resolve().parents[4]/'output/rust-engine/target/release/dmin-rust-engine')
    ap.add_argument('--input',type=Path,required=True)
    ap.add_argument('--slow-input',type=Path)
    ap.add_argument('--output',type=Path,required=True)
    args=ap.parse_args();args.output.mkdir(parents=True,exist_ok=True)
    with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
    base=f'http://127.0.0.1:{port}'
    def call(path,method='GET',body=None,key=None):
        headers={'Content-Type':'application/json'}
        if key:headers['Idempotency-Key']=key
        req=urllib.request.Request(base+path,data=json.dumps(body).encode() if body is not None else None,method=method,headers=headers)
        try:
            with urllib.request.urlopen(req,timeout=30) as r:
                text=r.read();return r.status,json.loads(text) if text else None
        except urllib.error.HTTPError as e:return e.code,json.loads(e.read())
    def wait_job(job,timeout=30):
        deadline=time.monotonic()+timeout
        while time.monotonic()<deadline:
            status,j=call('/plan-jobs/'+job)
            assert status==200,(status,j)
            if j['status'] in ['SUCCEEDED','FAILED']:return j
            time.sleep(0.05)
        raise AssertionError('job did not finish')
    with (args.output/'server.log').open('w') as log:
        server=subprocess.Popen([str(args.binary.resolve()),'serve','--bind',f'127.0.0.1:{port}'],stdout=log,stderr=log)
        try:
            deadline=time.monotonic()+10
            while True:
                try:status,health=call('/health');break
                except urllib.error.URLError:
                    if time.monotonic()>deadline or server.poll() is not None:raise
                    time.sleep(0.05)
            assert status==200 and health['engine']['implementation']=='rust'
            status,p=call('/params');assert status==200 and len(p['fields'])>50
            status,p=call('/params/validate','POST',{'params':{'solver':{'workers':2}}});assert status==200 and p['changed']==['solver.workers']
            status,p=call('/plan-jobs','POST',{});assert status==400 and p['errors']
            req=json.loads(args.input.read_text())
            status,j=call('/plan-jobs','POST',req,'same-request');assert status==202
            status,again=call('/plan-jobs','POST',req,'same-request');assert status==202 and again['job_id']==j['job_id']
            changed=copy.deepcopy(req);changed['name']='different-body'
            status,p=call('/plan-jobs','POST',changed,'same-request');assert status==409 and p['code']=='ERR_CONFLICT'
            done=wait_job(j['job_id']);assert done['status']=='SUCCEEDED',done
            assert done['result']['plan']['total_cents']==10400000
            status,direct=call('/plans','POST',req);assert status==200 and direct['plan']['total_cents']==10400000
            cancelled=False
            if args.slow_input:
                slow=json.loads(args.slow_input.read_text());slow.setdefault('params',{}).setdefault('solver',{}).update(workers=2,time_limit_s=60)
                status,long=call('/plan-jobs','POST',slow,'cancel-me');assert status==202
                deadline=time.monotonic()+5
                while time.monotonic()<deadline:
                    _,j=call('/plan-jobs/'+long['job_id'])
                    if j['status']=='RUNNING':break
                    time.sleep(0.02)
                assert j['status']=='RUNNING'
                _,queued=call('/plan-jobs','POST',req,'after-cancel')
                status,_=call('/plan-jobs/'+long['job_id'],'DELETE');assert status==204
                status,_=call('/plan-jobs/'+long['job_id']);assert status==404
                # A serial worker must release its CPU process before this can finish.
                done=wait_job(queued['job_id'],5);assert done['status']=='SUCCEEDED',done
                status,new=call('/plan-jobs','POST',slow,'cancel-me');assert status==202 and new['job_id']!=long['job_id']
                status,_=call('/plan-jobs/'+new['job_id'],'DELETE');assert status==204
                cancelled=True
            report={'health':True,'parameter_metadata':True,'parameter_validation':True,'input_validation':True,
                    'jobs':True,'idempotency':True,'idempotency_conflict':True,'synchronous_plan':True,
                    'running_cancellation_releases_worker':cancelled}
            (args.output/'report.json').write_text(json.dumps(report,indent=2))
            print('PASS '+json.dumps(report),flush=True)
        finally:
            server.terminate()
            try:server.wait(timeout=5)
            except subprocess.TimeoutExpired:server.kill();server.wait()


if __name__=='__main__':main()
