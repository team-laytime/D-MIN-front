#!/usr/bin/env python3
"""Independent Python oracle for the standalone Rust engine. Not used at runtime."""
import argparse
import copy
from datetime import timezone
import json
from pathlib import Path
import subprocess
import sys
import time


def timestamp(t):
    return int(t.replace(tzinfo=timezone.utc).timestamp()*1_000_000)


def python_context(request):
    from berth_sim.api.schemas import PlanRequest
    from berth_sim.api.service import dataset_from_request, blocks_from, fixes_from, requirements_from, _dt
    from berth_sim.params import from_dict, use
    from berth_sim.plan_run import load_context
    r=PlanRequest.model_validate(request)
    use(from_dict(r.params))
    return load_context(dataset_from_request(r),blocks_from(r),[(_dt(t.start),_dt(t.end)) for t in r.typhoons],
                        start=_dt(r.start),fixes=fixes_from(r),requirements=requirements_from(r))


def prepared_parity(ctx,rs):
    from berth_sim.after_etb.s12_demurrage_fee import fee_cents
    assert rs['start']==timestamp(ctx.table.start)
    assert rs['step']==int(ctx.table.step.total_seconds()*1_000_000)
    assert rs['slots']==ctx.table.n_slots
    ids=[v['call_sign'].strip()+'-'+v['entry_year'].strip()+'-'+v['voyage'].strip()+('-'+v['stay_seq'].strip() if v.get('stay_seq') else '') for v in rs['req']['vessels']]
    berths=[b['berth'] for b in rs['req']['master']['berths']]
    assert [ids[i] for i in rs['planned']]==[v.vessel_id for v in ctx.table.vessels]
    assert rs['dropped']==ctx.dropped
    count=0
    aliases={'fee':'fee','fee_c':'fee_c','etu':'etu','ls':'laytime_start','le':'laytime_end','hose':'hose_off','dem':'demurrage_min','wx':'weather_min'}
    for r in rs['rows']:
        key=(ids[r['vessel']],berths[r['berth']])
        expected=list(ctx.table.row(*key).codes)
        if r['codes']!=expected:
            diff=[(i,a,b) for i,(a,b) in enumerate(zip(r['codes'],expected)) if a!=b]
            raise AssertionError(f'feasibility {key}: {diff[:8]}')
        cost=ctx.costs.get(key)
        if cost is None:
            assert all(x==-1 for x in r['fee_c'])
            continue
        for rust_name,python_name in aliases.items():
            a,b=r[rust_name],list(getattr(cost,python_name))
            if a!=b:
                diff=[(i,x,y) for i,(x,y) in enumerate(zip(a,b)) if x!=y]
                raise AssertionError(f'cost table {key} {rust_name}: {diff[:8]}')
        count+=len(r['fee_c'])
    assert len(rs['tanks']['tanks'])==len(ctx.tanks.tanks)
    for actual,expected in zip(rs['tanks']['tanks'],ctx.tanks.tanks.values()):
        for a,b in [('name','name'),('count','n_tanks'),('capacity','capacity'),('initial','initial'),('lo','lo'),('hi','hi'),('inflow','inflow'),('outflow','outflow')]:
            assert actual[a]==getattr(expected,b),(expected.name,a,actual[a],getattr(expected,b))
        assert abs(actual['rate']-expected.rate_per_h)<1e-7,(expected.name,'rate',actual['rate'],expected.rate_per_h)
        assert len(actual['prefix'])==len(expected.prefix)
        assert all(abs(a-b)<1e-6 for a,b in zip(actual['prefix'],expected.prefix))
    return count


def validate_plan(ctx,response):
    from berth_sim.cpsat_model import BerthModel,Assignment,SolveResult
    from berth_sim.api.service import _dt,_requirements
    from berth_sim.api.schemas import PlanResponse
    from ortools.sat.python import cp_model
    from datetime import datetime
    PlanResponse.model_validate(response)
    plan=response['plan']
    if plan is None:
        return {'status':response['status'],'plan':False}
    m=BerthModel(ctx.table,ctx.costs,ctx.data,ctx.stays,ctx.home or {},tanks=ctx.tanks,
                 count_moves=False,tank_wait=ctx.use_tanks,tank_soft=True,requirements=ctx.requirements,req_soft=True)
    assigned={}
    for v in plan['vessels']:
        dt=datetime.fromisoformat(v['etb'].replace('Z','+00:00'))
        t=_dt(dt)
        slot=int((t-ctx.table.start)/ctx.table.step)
        key=(v['vessel_id'],v['berth'])
        assert key in ctx.costs and ctx.costs[key].fee_c[slot]>=0
        assert ctx.costs[key].fee_c[slot]==v['demurrage_cents']
        assigned[v['vessel_id']]=Assignment(*key,slot,t,round(v['demurrage_cents']/100))
    assert set(assigned)=={v for v,_ in ctx.costs}
    res=SolveResult(response['status'],round(plan['total_cents']/100),None,0,assigned,0,len(ctx.costs))
    assert m.gap_waits(res)==[],m.gap_waits(res)
    placed={(v.vessel_id,v.berth):v.slot for v in assigned.values()}
    violations={k:m.tank_violation(k,placed) for k in ctx.tanks.tanks}
    expected={k:v for k,v in violations.items() if v!=(0,0)}
    assert expected=={v['tank']:(v['short_t'],v['over_t']) for v in plan['tank_violation']}
    assert _requirements(m.requirement_report(res))==plan['requirements']
    assert plan['total_cents']==sum(v['demurrage_cents'] for v in plan['vessels'])
    for p in m.pairs:
        chosen=assigned.get(p[0])
        active=chosen is not None and chosen.berth==p[1]
        m.m.add(m.use[p]==int(active))
        if active:m.m.add(m.start[p]==chosen.slot)
    solver=cp_model.CpSolver();solver.parameters.num_workers=1;solver.parameters.max_time_in_seconds=10
    status=solver.solve(m.m)
    assert status in (cp_model.FEASIBLE,cp_model.OPTIMAL),solver.response_stats()
    return {'status':response['status'],'plan':True,'vessels':len(assigned),'total_cents':plan['total_cents'],
            'validated_by_original_cpsat':True}


def cases():
    from berth_sim.api.examples import plan_request
    base=plan_request()
    base.setdefault('params',{}).setdefault('solver',{}).update(workers=1,time_limit_s=5)
    result=[('basic',base)]
    def case(name,mutate):
        r=copy.deepcopy(base);mutate(r);result.append((name,r))
    case('fixed',lambda r:r.update(fixes=[{'vessel_id':'TST1-2026-001','berth':'#6','etb':'2026-11-12T12:00:00+09:00'}]))
    def unload(r):
        r['vessels'][2]['biz']='DI'
        r['requirements']=[{'kind':'UNLOAD_BY','at':'2026-11-12T12:00:00+09:00','cargo_groups':['DSL'],'min_qty':30000}]
    case('unload-deadline',unload)
    case('load-from',lambda r:r.update(requirements=[{'kind':'LOAD_FROM','at':'2026-11-11T12:00:00+09:00','material_codes':['MAT-DSL']}]))
    case('partial-bbl',lambda r:r.update(requirements=[{'kind':'LOAD_BY','at':'2026-11-12T12:00:00+09:00','cargo_groups':['DSL'],'min_qty':439800,'unit':'BBL','bbl_per_ton':7.33}]))
    def wx(r):
        r['weather']=[{'time':'2026-11-10T04:00:00+09:00','wind_ms':17,'thunder':False}]
        r['blocks']=[{'start':'2026-11-10T01:00:00+09:00','end':'2026-11-10T05:00:00+09:00','kind':'WEATHER','berths':['6']}]
    case('weather',wx)
    def prod(r):
        r['production_plan']=[{'tank':'석유제품 반출','week_start':'2026-11-09','rate_t_per_h':500}]
        r['tank_settings']=[{'tank':'석유제품 반출','tanks':13,'initial_pct':50}]
    case('production',prod)
    def buffers(r):
        r['params']['shifting']={'vessel_buffer':True,'work_buffer_scale':0.5}
        for v in r['vessels']:
            v['arrival_buffer_h']=1.25
            v['work_buffer_h']={b:0.75 for b in v['rate_t_per_h']}
    case('buffers',buffers)
    def paired(r,small=False):
        names={'6':'4-1','7':'4-2'}
        for b in r['master']['berths']:b['berth']=names[b['berth'].lstrip('#')]
        for b in r['master']['products']:b['berth']=names[b['berth']]
        r['vessels'][1]['cargo_group']='NAPH'
        for b in ['4-1','4-2']:r['master']['products'].append({'berth':b,'group':'NAPH','product_class':'PP'})
        for v in r['vessels']:
            v['rate_t_per_h']={names[k]:rate for k,rate in v['rate_t_per_h'].items()}
            v['grt']=3000 if small else 10000
    case('paired-berths',paired)
    case('paired-small',lambda r:paired(r,True))
    def same_call(r):
        for k,v in enumerate(r['vessels'][:2],1):
            v['call_sign']='TST1';v['stay_seq']=str(k)
        r['vessels'][1]['multi_berth']='SAME_JOB_SHIFT'
    case('same-call',same_call)
    def typhoon(r):
        r['weather']=[{'time':f'2026-11-10T{h:02}:00:00+09:00','wind_ms':0} for h in range(3,7)]
        r['typhoons']=[{'start':'2026-11-10T04:00:00+09:00','end':'2026-11-10T06:00:00+09:00'}]
    case('typhoon',typhoon)
    def pressure(r):
        r['tank_settings']=[{'tank':'석유제품 반출','tanks':13,'initial_pct':20.5,'rate_t_per_h':0}]
    case('tank-pressure',pressure)
    def fractional(r):
        r['params']['horizon']['slot_min']=15
        r['params']['after_etb']={'etb_to_start_h':1.25,'finish_to_etu_h':2.25,'weather_deduct_pct':75}
        for v in r['vessels']:v['rate_t_per_h']={'6':997.5,'7':1001.3}
    case('fractional-time',fractional)
    def crude(r):
        r['vessels']=r['vessels'][:1]
        v=r['vessels'][0];v.update(dwt=100000,grt=76000,product_class='CR',vessel_type='원유선',cargo_group='CRUDE',ship_class='SUEZ',rate_t_per_h={'BUOY2':1000})
        r['master']['berths']=[{'berth':'#2 Buoy','max_dwt':200000,'max_draft':25}]
        r['master']['products']=[{'berth':'BUOY2','group':'CRUDE','product_class':'CR'}]
        r['master']['vessel_types']={'CR':'원유선'}
    case('crude-buoy',crude)
    def actual(r):
        from datetime import datetime,timedelta
        for k,v in enumerate(r['vessels']):
            bt=datetime.fromisoformat('2026-11-10T08:00:00+09:00')+timedelta(hours=32*k)
            v.update(berthed=bt.isoformat(),unberthed=(bt+timedelta(hours=33)).isoformat(),actual_berth='6' if k%2==0 else '7')
    case('actual-baseline',actual)
    def history(r):
        from datetime import datetime,timedelta
        prod(r)
        v=copy.deepcopy(r['vessels'][0]);v.update(call_sign='HISTORY',eta='2026-11-08T06:00:00+09:00',berthed='2026-11-08T08:00:00+09:00',unberthed='2026-11-10T15:00:00+09:00',actual_berth='6',qty=50000)
        r['vessels'].append(v)
    case('production-history',history)
    return result


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--engine',type=Path,required=True)
    ap.add_argument('--binary',type=Path,default=Path(__file__).resolve().parents[4]/'output/rust-engine/target/release/dmin-rust-engine')
    ap.add_argument('--output',type=Path,required=True)
    ap.add_argument('--snapshot',type=Path,action='append')
    ap.add_argument('--only',action='append')
    ap.add_argument('--skip-synthetic', action='store_true')
    ap.add_argument('--extended-only', action='store_true')
    args=ap.parse_args();sys.path.insert(0,str(args.engine.resolve()));args.output.mkdir(parents=True,exist_ok=True)
    todo=[] if args.skip_synthetic else cases()
    if args.extended_only:todo=todo[8:]
    for s in args.snapshot or []:
        data=json.loads(s.read_text());r=copy.deepcopy(data['candidates'][0]['request']);r.setdefault('params',{}).setdefault('solver',{}).update(time_limit_s=5,workers=2,max_gap_rounds=2,max_tank_gap_rounds=1)
        todo.append((s.stem,r))
    report=[]
    for name,request in todo:
        if args.only and name not in args.only:continue
        folder=args.output/name;folder.mkdir(exist_ok=True);inp=folder/'request.json';inp.write_text(json.dumps(request,ensure_ascii=False))
        print(f'CHECK {name}',flush=True)
        t=time.perf_counter();ctx=python_context(request);py_prepare=time.perf_counter()-t
        t=time.perf_counter();subprocess.run([str(args.binary.resolve()),'prepare','--input',str(inp),'--output',str(folder/'prepared.json')],check=True);rs_prepare_process=time.perf_counter()-t
        rs=json.loads((folder/'prepared.json').read_text());cells=prepared_parity(ctx,rs)
        t=time.perf_counter();subprocess.run([str(args.binary.resolve()),'solve','--input',str(inp),'--output',str(folder/'response.json')],check=True);rs_seconds=time.perf_counter()-t
        response=json.loads((folder/'response.json').read_text());validation=validate_plan(ctx,response)
        from berth_sim.api.service import solve
        t=time.perf_counter();status,py=solve(request);py_seconds=time.perf_counter()-t
        assert status==200,py
        (folder/'python-response.json').write_text(json.dumps(py,ensure_ascii=False))
        assert response['baseline']==py['baseline'],(name,'baseline differs')
        for a,b in zip(response['tanks'],py['tanks']):
            for k in ['tank','tanks','capacity_t','safe_min_t','safe_max_t','initial_t','start','step_min','baseline_levels_t']:
                assert a[k]==b[k],(name,'tank metadata/baseline',k)
        if name not in ('snapshot','2025-10-03'):
            assert response['status']==py['status'],(name,'status',response['status'],py['status'])
            assert response['plan']['total_cents']==py['plan']['total_cents'],(name,'fee',response['plan']['total_cents'],py['plan']['total_cents'])
        row={'case':name,'prepared_cells':cells,'prepared_parity':True,'python_prepare_s':py_prepare,'rust_prepare_process_with_json_s':rs_prepare_process,'python_request_s':py_seconds,'rust_request_process_s':rs_seconds,'python_total_cents':py['plan']['total_cents'] if py.get('plan') else None,**validation}
        report.append(row);(args.output/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print(json.dumps(row),flush=True)
    print(f'PASS {len(report)} cases',flush=True)


if __name__=='__main__':main()
