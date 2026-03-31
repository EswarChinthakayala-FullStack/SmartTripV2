import * as React from "react"
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { DayPicker, getDefaultClassNames } from "react-day-picker"
import { cn } from "@/lib/utils"

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = "label",
  formatters,
  components,
  ...props
}) {
  const defaultClassNames = getDefaultClassNames()

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn(
        "p-4 [--cell-size:2.25rem]",
        "bg-white dark:bg-[#1c1b18]",
        "rounded-2xl border border-black/[0.07] dark:border-white/[0.06]",
        "shadow-[0_4px_24px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.35)]",
        String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
        String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
        className
      )}
      captionLayout={captionLayout}
      formatters={{
        formatMonthDropdown: (date) =>
          date.toLocaleString("default", { month: "short" }),
        ...formatters,
      }}
      classNames={{
        root: cn("w-fit", defaultClassNames.root),

        months: cn(
          "relative flex flex-col gap-4 md:flex-row",
          defaultClassNames.months
        ),

        month: cn("flex w-full flex-col gap-3", defaultClassNames.month),

        nav: cn(
          "absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1",
          defaultClassNames.nav
        ),

        button_previous: cn(
          "h-[--cell-size] w-[--cell-size] select-none p-0 rounded-lg",
          "flex items-center justify-center",
          "text-[#7c7269] dark:text-[#8a8278]",
          "hover:bg-black/[0.05] dark:hover:bg-white/[0.06]",
          "hover:text-[#1a1816] dark:hover:text-[#f0ede6]",
          "disabled:opacity-30 disabled:pointer-events-none",
          "transition-all duration-150",
          defaultClassNames.button_previous
        ),

        button_next: cn(
          "h-[--cell-size] w-[--cell-size] select-none p-0 rounded-lg",
          "flex items-center justify-center",
          "text-[#7c7269] dark:text-[#8a8278]",
          "hover:bg-black/[0.05] dark:hover:bg-white/[0.06]",
          "hover:text-[#1a1816] dark:hover:text-[#f0ede6]",
          "disabled:opacity-30 disabled:pointer-events-none",
          "transition-all duration-150",
          defaultClassNames.button_next
        ),

        month_caption: cn(
          "flex h-[--cell-size] w-full items-center justify-center px-[--cell-size]",
          defaultClassNames.month_caption
        ),

        dropdowns: cn(
          "flex h-[--cell-size] w-full items-center justify-center gap-1.5 text-[13px] font-semibold",
          defaultClassNames.dropdowns
        ),

        dropdown_root: cn(
          "relative rounded-lg border border-black/[0.09] dark:border-white/[0.08]",
          "bg-[#faf8f0] dark:bg-[#141312]",
          "focus-within:border-[#d97757]/60 focus-within:ring-2 focus-within:ring-[#d97757]/10",
          "transition-all duration-150",
          defaultClassNames.dropdown_root
        ),

        dropdown: cn(
          "absolute inset-0 opacity-0 cursor-pointer",
          defaultClassNames.dropdown
        ),

        caption_label: cn(
          "select-none text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]",
          captionLayout !== "label" && [
            "flex h-8 items-center gap-1 rounded-lg px-2",
            "hover:bg-black/[0.05] dark:hover:bg-white/[0.06]",
            "transition-all duration-150",
            "[&>svg]:size-3.5 [&>svg]:text-[#7c7269] dark:[&>svg]:text-[#8a8278]",
          ],
          defaultClassNames.caption_label
        ),

        table: "w-full border-collapse",

        weekdays: cn("flex", defaultClassNames.weekdays),

        weekday: cn(
          "flex-1 select-none text-[11px] font-medium",
          "text-[#7c7269] dark:text-[#8a8278]",
          "text-center pb-1",
          defaultClassNames.weekday
        ),

        week: cn("mt-1 flex w-full", defaultClassNames.week),

        week_number_header: cn(
          "w-[--cell-size] select-none",
          defaultClassNames.week_number_header
        ),

        week_number: cn(
          "text-[11px] text-[#7c7269]/60 dark:text-[#8a8278]/60 select-none",
          defaultClassNames.week_number
        ),

        day: cn(
          "group/day relative aspect-square h-full w-full select-none p-0 text-center",
          "[&:first-child[data-selected=true]_button]:rounded-l-lg",
          "[&:last-child[data-selected=true]_button]:rounded-r-lg",
          defaultClassNames.day
        ),

        range_start: cn(
          "bg-[#d97757]/10 dark:bg-[#d97757]/15 rounded-l-lg",
          defaultClassNames.range_start
        ),

        range_middle: cn(
          "bg-[#d97757]/10 dark:bg-[#d97757]/15 rounded-none",
          defaultClassNames.range_middle
        ),

        range_end: cn(
          "bg-[#d97757]/10 dark:bg-[#d97757]/15 rounded-r-lg",
          defaultClassNames.range_end
        ),

        today: cn(
          "rounded-lg",
          "bg-black/[0.04] dark:bg-white/[0.04]",
          "data-[selected=true]:rounded-none",
          defaultClassNames.today
        ),

        outside: cn(
          "text-[#7c7269]/40 dark:text-[#8a8278]/40 aria-selected:text-[#7c7269]/40",
          defaultClassNames.outside
        ),

        disabled: cn(
          "text-[#7c7269]/30 dark:text-[#8a8278]/30 opacity-50 pointer-events-none",
          defaultClassNames.disabled
        ),

        hidden: cn("invisible", defaultClassNames.hidden),

        ...classNames,
      }}
      components={{
        Root: ({ className, rootRef, ...props }) => (
          <div data-slot="calendar" ref={rootRef} className={cn(className)} {...props} />
        ),

        Chevron: ({ className, orientation, ...props }) => {
          if (orientation === "left")
            return <ChevronLeftIcon className={cn("size-4", className)} {...props} />
          if (orientation === "right")
            return <ChevronRightIcon className={cn("size-4", className)} {...props} />
          return <ChevronDownIcon className={cn("size-4", className)} {...props} />
        },

        DayButton: CalendarDayButton,

        WeekNumber: ({ children, ...props }) => (
          <td {...props}>
            <div className="flex size-[--cell-size] items-center justify-center text-center">
              {children}
            </div>
          </td>
        ),

        ...components,
      }}
      {...props}
    />
  )
}

function CalendarDayButton({ className, day, modifiers, ...props }) {
  const defaultClassNames = getDefaultClassNames()
  const ref = React.useRef(null)

  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus()
  }, [modifiers.focused])

  return (
    <button
      ref={ref}
      data-day={day.date.toLocaleDateString()}
      data-selected-single={
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle
      }
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      className={cn(
        // Base
        "flex aspect-square h-auto w-full min-w-[--cell-size] items-center justify-center",
        "rounded-lg text-[13px] font-medium leading-none",
        "transition-all duration-150 outline-none",

        // Default state
        "text-[#1a1816] dark:text-[#f0ede6]",
        "hover:bg-black/[0.05] dark:hover:bg-white/[0.06]",

        // Single selected — terracotta fill
        "data-[selected-single=true]:bg-[#d97757]",
        "data-[selected-single=true]:text-white",
        "data-[selected-single=true]:shadow-[0_2px_8px_rgba(217,119,87,0.35)]",
        "data-[selected-single=true]:hover:bg-[#c96a4a]",

        // Range start
        "data-[range-start=true]:bg-[#d97757]",
        "data-[range-start=true]:text-white",
        "data-[range-start=true]:shadow-[0_2px_8px_rgba(217,119,87,0.35)]",
        "data-[range-start=true]:rounded-l-lg data-[range-start=true]:rounded-r-none",

        // Range end
        "data-[range-end=true]:bg-[#d97757]",
        "data-[range-end=true]:text-white",
        "data-[range-end=true]:shadow-[0_2px_8px_rgba(217,119,87,0.35)]",
        "data-[range-end=true]:rounded-r-lg data-[range-end=true]:rounded-l-none",

        // Range middle — soft tint
        "data-[range-middle=true]:bg-[#d97757]/10 dark:data-[range-middle=true]:bg-[#d97757]/15",
        "data-[range-middle=true]:text-[#d97757]",
        "data-[range-middle=true]:rounded-none",
        "data-[range-middle=true]:hover:bg-[#d97757]/15 dark:data-[range-middle=true]:hover:bg-[#d97757]/20",

        // Focus ring
        "group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10",
        "group-data-[focused=true]/day:ring-2 group-data-[focused=true]/day:ring-[#d97757]/40",
        "group-data-[focused=true]/day:ring-offset-1",

        // Sub-text (events dots etc.)
        "[&>span]:text-[10px] [&>span]:opacity-60",

        defaultClassNames.day,
        className
      )}
      {...props}
    />
  )
}

export { Calendar, CalendarDayButton }