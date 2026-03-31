import {
  CircleCheck,
  Info,
  LoaderCircle,
  OctagonX,
  TriangleAlert,
} from "lucide-react"
import { useTheme } from "next-themes"
import { Toaster as Sonner } from "sonner"

const Toaster = ({ ...props }) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme}
      className="toaster group"
      position="bottom-right"
      gap={8}
      icons={{
        success: <CircleCheck  className="h-4 w-4 text-[#d97757]" />,
        info:    <Info         className="h-4 w-4 text-[#d97757]" />,
        warning: <TriangleAlert className="h-4 w-4 text-amber-500" />,
        error:   <OctagonX     className="h-4 w-4 text-red-500"   />,
        loading: <LoaderCircle className="h-4 w-4 text-[#d97757] animate-spin" />,
      }}
      toastOptions={{
        classNames: {
          toast: [
            // surface
            "group toast",
            "!bg-white dark:!bg-[#1c1b18]",
            "!border !border-black/[0.07] dark:!border-white/[0.06]",
            "!shadow-[0_8px_32px_rgba(0,0,0,0.10)] dark:!shadow-[0_8px_32px_rgba(0,0,0,0.30)]",
            "!rounded-xl",
            // text
            "!text-[#1a1816] dark:!text-[#f0ede6]",
            // layout
            "!px-4 !py-3 !gap-3",
            // icon badge area
            "[&>[data-icon]]:!w-7 [&>[data-icon]]:!h-7",
            "[&>[data-icon]]:!rounded-lg",
            "[&>[data-icon]]:!bg-[#d97757]/10",
            "[&>[data-icon]]:!flex [&>[data-icon]]:!items-center [&>[data-icon]]:!justify-center",
            "[&>[data-icon]]:!shrink-0",
          ].join(" "),

          title:       "!text-[13px] !font-semibold !text-[#1a1816] dark:!text-[#f0ede6]",
          description: "!text-[12px] !leading-relaxed !text-[#7c7269] dark:!text-[#8a8278]",

          actionButton: [
            "!h-7 !px-3 !rounded-lg",
            "!text-[11px] !font-semibold",
            "!bg-[#d97757] !text-white",
            "!shadow-[0_2px_8px_rgba(217,119,87,0.25)]",
            "hover:!shadow-[0_4px_14px_rgba(217,119,87,0.35)]",
            "hover:!-translate-y-px active:!translate-y-0",
            "!transition-all !duration-150",
          ].join(" "),

          cancelButton: [
            "!h-7 !px-3 !rounded-lg",
            "!text-[11px] !font-medium",
            "!bg-[#faf8f0] dark:!bg-[#141312]",
            "!border !border-black/[0.09] dark:!border-white/[0.08]",
            "!text-[#7c7269] dark:!text-[#8a8278]",
            "hover:!text-[#1a1816] dark:hover:!text-[#f0ede6]",
            "!transition-all !duration-150",
          ].join(" "),

          // Type-specific icon badge tints
          error:   "[&>[data-icon]]:!bg-red-500/10",
          warning: "[&>[data-icon]]:!bg-amber-500/10",
          success: "[&>[data-icon]]:!bg-[#d97757]/10",
          info:    "[&>[data-icon]]:!bg-[#d97757]/10",

          closeButton: [
            "!w-6 !h-6 !rounded-lg",
            "!bg-[#faf8f0] dark:!bg-[#141312]",
            "!border !border-black/[0.07] dark:!border-white/[0.06]",
            "!text-[#7c7269] dark:!text-[#8a8278]",
            "hover:!text-[#1a1816] dark:hover:!text-[#f0ede6]",
            "!transition-all !duration-150",
          ].join(" "),
        },
      }}
      {...props}
    />
  )
}

export { Toaster }