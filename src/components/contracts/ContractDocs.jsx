import { useApp } from "../../stores/AppProvider.jsx";
import { useContract, dealViews, removeReg, registerFiles, registerText, pickDeal } from "../../hooks/useContract.js";
import { useState, useRef } from "react";
import ContractDocsView from "./ContractDocsView.jsx";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
function ContractDocs() {
  const {
    role,
    go
  } = useApp();
  const s = useContract();
  const [text, setText] = useState('');
  const [drag, setDrag] = useState(false);
  const [onlyErr, setOnlyErr] = useState(false);
  const [del, setDel] = useState(null);
  const fileRef = useRef(null);
  const pasteRef = useRef(null);
  const views = dealViews(s);
  const viewOf = docId => views.find(v => v.docs.some(d => d.doc_id === docId));
  const errCount = s.regs.filter(r => r.error).length;
  const regs = [...s.regs].reverse().filter(r => !onlyErr || r.error);
  const retry = r => {
    removeReg(r.no);
    if (r.form === 'paste') pasteRef.current?.focus();else fileRef.current?.click();
  };
  const files = list => {
    registerFiles([...list], role.name);
    setDrag(false);
  };
  const paste = () => {
    registerText(text, role.name);
    setText('');
  };
  const open = view => {
    pickDeal(view.key);
    go('terms');
  };
  return <ContractDocsView del={del} drag={drag} errCount={errCount} fileRef={fileRef} files={files} onlyErr={onlyErr} open={open} paste={paste} pasteRef={pasteRef} regs={regs} retry={retry} s={s} setDel={setDel} setDrag={setDrag} setOnlyErr={setOnlyErr} setText={setText} text={text} viewOf={viewOf} views={views} />;
}
export default withStyles(ContractDocs, [styles]);
