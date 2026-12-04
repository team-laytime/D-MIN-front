import { checkText } from "../../utils/views/ContractTerms.js";
function CheckLabel({
  c
}) {
  return <span className={"num"}>{checkText(c)}</span>;
}
export default CheckLabel;
