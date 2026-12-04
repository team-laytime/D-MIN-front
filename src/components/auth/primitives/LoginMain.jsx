import styled from "@emotion/styled";
const LoginMain = styled.form`
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--bg-2);
  border: 1px solid var(--line);

  &::before {
    content: '';
    position: absolute;
    width: 7px;
    height: 7px;
    pointer-events: none;
    z-index: 1;
  }
  &::after {
    content: '';
    position: absolute;
    width: 7px;
    height: 7px;
    pointer-events: none;
    z-index: 1;
  }
  &::before {
    top: -1px;
    left: -1px;
    border-top: 1px solid var(--line-3);
    border-left: 1px solid var(--line-3);
  }
  &::after {
    bottom: -1px;
    right: -1px;
    border-bottom: 1px solid var(--line-3);
    border-right: 1px solid var(--line-3);
  }

  & .bp6-label {
    font-size: calc(14px * var(--fs));
    margin-bottom: 6px;
  }
  & .bp6-input {
    height: 42px;
    padding: 0 12px;
    font-size: calc(14px * var(--fs));
  }
  & .bp6-button.bp6-large {
    min-height: 44px;
    font-size: calc(15px * var(--fs));
    margin-top: 4px;
    border-radius: 4px;
  }
  & .login-signup-btn {
    margin-top: 10px;
  }
  & .bp6-button.login-signup-btn {
    margin-top: 0;
  }
  & .panel-body {
    overflow: visible;
  }
  & .bp6-form-group label.bp6-label {
    display: flex;
    align-items: baseline;
    gap: 2px;
  }
  & .bp6-label .bp6-text-muted {
    color: var(--lg-red);
  }
  & .bp6-html-select select {
    height: 42px;
    padding: 0 30px 0 12px;
    font-size: calc(14px * var(--fs));
    border-radius: 4px;
  }
  & .bp6-html-select .bp6-icon {
    top: 13px;
    right: 10px;
    color: var(--lg-sub);
  }
  & .bp6-input:invalid:not(:placeholder-shown) {
    box-shadow: inset 0 0 0 1px var(--lg-line);
  }
`;
export default LoginMain;
