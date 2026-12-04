import styled from "@emotion/styled";
function AuthLayout({
  isSignup,
  children
}) {
  return <LoginContainer className={'login-page'}>
    <LoginStage className={'login-stage'}>
      <LoginSide className={`login-side${isSignup ? ' is-signup' : ''}`}>
        <LoginLogo className={'login-logo'}>
          <img src="/brand/dmin-logo.png" alt="" width="44" height="44" />
          <LoginWord className={'login-word'}>D-MIN</LoginWord>
        </LoginLogo>
        {children}
      </LoginSide>
    </LoginStage>
    <LoginFooter className={'login-footer'}></LoginFooter>
  </LoginContainer>;
}
export default AuthLayout;
const LoginContainer = styled.div`
  --lg-red: #ea002c;
  --lg-orange: #f47725;
  --lg-ink: #1d1d1f;
  --lg-sub: #6b6f76;
  --lg-line: #dcdfe4;
  --fg: var(--lg-ink);
  --fg-2: var(--lg-sub);
  --accent: var(--lg-orange);
  /* 세로 flex: 가운데 무대(카드)가 남는 높이를 다 쓰고, 푸터는 흐름 안에서 항상 맨 아래. 확대, 축소해도 같은 배치 */
  position: relative;
  height: 100vh;
  height: 100dvh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  color: var(--lg-ink);
  /* 위쪽은 빨강→주황 띠, 아래는 연한 회색. 가운데 흰 카드 하나(일반 솔루션 로그인 문법) */
  background:
    radial-gradient(
      120% 60% at 15% 52%,
      rgba(255, 255, 255, 0.1) 0 40%,
      transparent 41%
    ),
    radial-gradient(
      120% 60% at 90% 56%,
      rgba(255, 255, 255, 0.08) 0 38%,
      transparent 39%
    ),
    linear-gradient(180deg, transparent 0 50%, #f3f4f6 50% 100%),
    linear-gradient(
      120deg,
      var(--lg-red) 0%,
      #f2452a 45%,
      var(--lg-orange) 100%
    );
`;
const LoginStage = styled.main`
  flex: 1 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 24px 9vh;
`;
const LoginSide = styled.div`
  position: relative;
  flex: 0 0 auto;
  width: 400px;
  max-width: 100%;
  padding: 30px 30px 32px;
  background: #fff;
  border-radius: 12px;
  box-shadow:
    0 18px 48px rgba(60, 20, 10, 0.18),
    0 2px 6px rgba(0, 0, 0, 0.06);

  & .login-card {
    width: 100%;
    background: #fff;
    border: 0;
    box-shadow: none;
  }
  & .panel-head {
    height: auto;
    min-height: 0;
    padding: 0 0 10px;
    gap: 12px;
    background: transparent;
    border-bottom: 2px solid var(--lg-red);
  }
  & .panel-code {
    color: var(--lg-red);
    font-size: calc(12px * var(--fs));
  }
  & .panel-title {
    color: var(--lg-ink);
    font-size: calc(17px * var(--fs));
    font-weight: 700;
  }
  & .panel-desc {
    color: var(--lg-sub);
  }
  & .panel-body.pad {
    padding: 18px 0 0;
  }
  & .bp6-form-group {
    margin-bottom: 14px;
  }
  & .bp6-label {
    color: var(--lg-ink);
    font-weight: 600;
  }
  & .bp6-input {
    background: #fff;
    color: var(--lg-ink);
    box-shadow: inset 0 0 0 1px var(--lg-line);
    border-radius: 4px;
  }
  & .bp6-input::placeholder {
    color: #9aa0a8;
  }
  & .bp6-input:focus {
    box-shadow: inset 0 0 0 2px var(--lg-orange);
  }
  & .bp6-html-select select {
    background: #fff;
    color: var(--lg-ink);
    box-shadow: inset 0 0 0 1px var(--lg-line);
  }
  & .bp6-button.bp6-intent-primary {
    background: linear-gradient(90deg, var(--lg-red), var(--lg-orange));
    color: #fff;
    border: 0;
    border-radius: 4px;
    box-shadow: none;
  }
  & .bp6-button.bp6-intent-primary:hover {
    filter: brightness(1.05);
  }
  & .bp6-button:not(.bp6-intent-primary) {
    background: #fff;
    color: var(--lg-ink);
    box-shadow: inset 0 0 0 1px var(--lg-line);
  }
  & .bp6-button .bp6-icon {
    color: inherit;
  }
  & .tiny {
    color: var(--lg-sub);
  }
  & .muted {
    color: var(--lg-sub);
  }
  .bp6-dark & .login-signup-btn {
    background: #fff;
    color: var(--lg-red);
    box-shadow: inset 0 0 0 1px var(--lg-red);
    font-weight: 600;
  }
  & .login-signup-btn {
    background: #fff;
    color: var(--lg-red);
    box-shadow: inset 0 0 0 1px var(--lg-red);
    font-weight: 600;
  }
  .bp6-dark & .login-signup-btn:hover {
    background: #fff4f1;
  }
  & .login-signup-btn:hover {
    background: #fff4f1;
  }
  .bp6-dark & .bp6-label {
    color: var(--lg-ink);
  }
  .bp6-dark & .bp6-form-group label.bp6-label {
    color: var(--lg-ink);
  }
  .bp6-dark & .bp6-input {
    background: #fff;
    color: var(--lg-ink);
    box-shadow: inset 0 0 0 1px var(--lg-line);
  }
  .bp6-dark & .bp6-input:focus {
    box-shadow: inset 0 0 0 2px var(--lg-orange);
  }
  .bp6-dark & .bp6-html-select select {
    background: #fff;
    color: var(--lg-ink);
    box-shadow: inset 0 0 0 1px var(--lg-line);
  }
  .bp6-dark & .bp6-button:not(.bp6-intent-primary) {
    background: #fff;
    color: var(--lg-ink);
    box-shadow: inset 0 0 0 1px var(--lg-line);
  }
  & .login-card::before {
    display: none;
  }
  & .login-card::after {
    display: none;
  }
  .bp6-dark & .bp6-callout {
    background: #fdeeee;
    color: #b42318;
  }
  .bp6-dark & .bp6-callout .bp6-icon {
    color: #b42318;
  }
  .bp6-dark & .bp6-callout.bp6-intent-success {
    background: #eaf6ef;
    color: #1b6b3f;
  }
  .bp6-dark & .bp6-callout.bp6-intent-success .bp6-icon {
    color: inherit;
  }
  .bp6-dark & .bp6-callout .bp6-heading {
    color: inherit;
  }
  .bp6-dark & .bp6-button.login-signup-btn {
    margin-top: 10px;
    background: #fff;
    color: var(--lg-red);
    box-shadow: inset 0 0 0 1px var(--lg-red);
    font-weight: 600;
  }
  & .bp6-button.login-signup-btn {
    margin-top: 10px;
    background: #fff;
    color: var(--lg-red);
    box-shadow: inset 0 0 0 1px var(--lg-red);
    font-weight: 600;
  }
  .bp6-dark & .bp6-button.login-signup-btn:hover {
    background: #fff4f1;
  }
  & .bp6-button.login-signup-btn:hover {
    background: #fff4f1;
  }
  .bp6-dark & .bp6-button.login-signup-btn {
    margin-top: 0;
  }
  & .bp6-button.login-signup-btn {
    margin-top: 0;
  }
  @media (min-width: 1400px) and (min-height: 800px) {
    & {
      zoom: 1.2;
    }
  }
  @media (min-width: 1800px) and (min-height: 880px) {
    & {
      zoom: 1.35;
    }
  }
  @media (max-height: 690px) {
    & {
      zoom: 0.9;
    }
  }
  @media (max-height: 635px) {
    & {
      zoom: 0.8;
    }
  }
  @media (max-height: 580px) {
    & {
      zoom: 0.7;
    }
  }
  .bp6-dark & .bp6-html-select select:focus {
    box-shadow: inset 0 0 0 2px var(--lg-orange);
  }
  &.is-signup {
    zoom: 1;
  }
  @media (min-width: 1400px) and (min-height: 1070px) {
    &.is-signup {
      zoom: 1.2;
    }
  }
  @media (min-width: 1800px) and (min-height: 1185px) {
    &.is-signup {
      zoom: 1.35;
    }
  }
  @media (max-height: 914px) {
    &.is-signup {
      zoom: 0.9;
    }
  }
  @media (max-height: 838px) {
    &.is-signup {
      zoom: 0.8;
    }
  }
  @media (max-height: 762px) {
    &.is-signup {
      zoom: 0.7;
    }
  }
  @media (max-height: 686px) {
    &.is-signup {
      zoom: 0.6;
    }
  }
  .bp6-dark & .bp6-button:not(.bp6-intent-primary) .bp6-icon {
    color: var(--lg-ink);
  }
`;
const LoginLogo = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-bottom: 20px;

  & img {
    width: 44px;
    height: 44px;
  }
`;
const LoginWord = styled.span`
  font-family: var(--sans);
  font-size: calc(22px * var(--fs));
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--lg-ink);
`;
const LoginFooter = styled.footer`
  flex: 0 0 auto;
  padding: 14px 16px 18px;
  text-align: center;
  color: #5f6670;
  font-size: calc(13px * var(--fs));
  letter-spacing: 0.02em;
`;
