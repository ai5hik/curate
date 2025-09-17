import { Sun, Moon } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "./button";
import * as React from "react";

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  const current = theme === "system" ? undefined : theme;

  const toggle = React.useCallback(() => {
    setTheme(current === "dark" ? "light" : "dark");
  }, [current, setTheme]);

  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label="Toggle theme">
      {current === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </Button>
  );
}
