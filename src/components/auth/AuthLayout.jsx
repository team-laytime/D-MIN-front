import { useCssClassNames, withStyles } from '../../styles/StyleScope.jsx'
import styles from './auth.module.css'

function AuthLayout({ isSignup, children }) {
  const cx = useCssClassNames([styles])
  return <div className={cx('login-page')}>
    <main className={cx('login-stage')}>
      <div className={cx(`login-side${isSignup ? ' is-signup' : ''}`)}>
        <div className={cx('login-logo')}>
          <img src="/brand/dmin-logo.png" alt="" width="44" height="44" />
          <span className={cx('login-word')}>D-MIN</span>
        </div>
        {children}
      </div>
    </main>
    <footer className={cx('login-footer')}></footer>
  </div>
}
export default withStyles(AuthLayout, [styles])
