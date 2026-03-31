import { Moon, Sun } from "lucide-react"
import { useTheme } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

export function ModeToggle() {
  const { theme, setTheme } = useTheme()

  const isDark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)

  const toggle = () => setTheme(isDark ? "light" : "dark")

  return (
    <button
      onClick={toggle}
      aria-label="Toggle theme"
      className={cn(
        "relative flex items-center justify-center",
        "w-[34px] h-[34px] rounded-lg",
        "border border-black/[0.07] dark:border-white/[0.06]",
        "text-[#7c7269] dark:text-[#8a8278]",
        "hover:bg-black/[0.05] dark:hover:bg-white/[0.06]",
        "hover:text-[#1a1816] dark:hover:text-[#f0ede6]",
        "transition-all duration-150",
        "overflow-hidden"
      )}
    >
      {/* Sun icon — visible in light mode */}
      <Sun
        className={cn(
          "absolute w-4 h-4 transition-all duration-300 ease-in-out",
          isDark
            ? "opacity-0 scale-50 rotate-90 pointer-events-none"
            : "opacity-100 scale-100 rotate-0"
        )}
      />

      {/* Moon icon — visible in dark mode */}
      <Moon
        className={cn(
          "absolute w-4 h-4 transition-all duration-300 ease-in-out",
          isDark
            ? "opacity-100 scale-100 rotate-0"
            : "opacity-0 scale-50 -rotate-90 pointer-events-none"
        )}
      />
    </button>
  )
}