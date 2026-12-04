import { useTheme, toggleTheme } from "../../stores/theme.js";
import { Tooltip, Button } from "@blueprintjs/core";
function ThemeToggle() {
  const theme = useTheme();
  const next = theme === 'dark' ? '라이트' : '다크';
  return <Tooltip content={`${next} 모드로 전환`} placement="bottom">
      <Button variant="minimal" size="small" icon={theme === 'dark' ? 'flash' : 'moon'} aria-label={`${next} 모드로 전환`} onClick={toggleTheme} />
    </Tooltip>;
}
export default ThemeToggle;
