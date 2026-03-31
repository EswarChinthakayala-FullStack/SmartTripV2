import * as React from "react"
import * as SelectPrimitive from "@radix-ui/react-select"
import { Check, ChevronDown, ChevronUp } from "lucide-react"
import { cn } from "@/lib/utils"

const Select         = SelectPrimitive.Root
const SelectGroup    = SelectPrimitive.Group
const SelectValue    = SelectPrimitive.Value

/* ── Trigger ── */
const SelectTrigger = React.forwardRef(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      // layout
      "flex h-10 w-full items-center justify-between gap-2 px-3.5 rounded-lg",
      // colours
      "bg-[#faf8f0] dark:bg-[#141312]",
      "border border-black/[0.09] dark:border-white/[0.08]",
      "text-[13px] text-[#1a1816] dark:text-[#f0ede6]",
      // placeholder
      "data-[placeholder]:text-[#7c7269]/60 dark:data-[placeholder]:text-[#8a8278]/60",
      // focus
      "focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10",
      // disabled
      "disabled:cursor-not-allowed disabled:opacity-50",
      // text clamp
      "[&>span]:line-clamp-1",
      "transition-all duration-150",
      className
    )}
    {...props}
  >
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="w-4 h-4 text-[#7c7269] dark:text-[#8a8278] shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
))
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName

/* ── Scroll buttons ── */
const SelectScrollUpButton = React.forwardRef(({ className, ...props }, ref) => (
  <SelectPrimitive.ScrollUpButton
    ref={ref}
    className={cn(
      "flex cursor-default items-center justify-center py-1.5",
      "text-[#7c7269] dark:text-[#8a8278]",
      className
    )}
    {...props}
  >
    <ChevronUp className="w-4 h-4" />
  </SelectPrimitive.ScrollUpButton>
))
SelectScrollUpButton.displayName = SelectPrimitive.ScrollUpButton.displayName

const SelectScrollDownButton = React.forwardRef(({ className, ...props }, ref) => (
  <SelectPrimitive.ScrollDownButton
    ref={ref}
    className={cn(
      "flex cursor-default items-center justify-center py-1.5",
      "text-[#7c7269] dark:text-[#8a8278]",
      className
    )}
    {...props}
  >
    <ChevronDown className="w-4 h-4" />
  </SelectPrimitive.ScrollDownButton>
))
SelectScrollDownButton.displayName = SelectPrimitive.ScrollDownButton.displayName

/* ── Content (dropdown panel) ── */
const SelectContent = React.forwardRef(({ className, children, position = "popper", ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      position={position}
      className={cn(
        // base
        "relative z-50 min-w-[8rem] overflow-hidden rounded-xl",
        // colours
        "bg-[#fffdf5] dark:bg-[#1c1b18]",
        "border border-black/[0.07] dark:border-white/[0.06]",
        // shadow
        "shadow-[0_8px_32px_rgba(0,0,0,0.10),0_2px_8px_rgba(0,0,0,0.06)]",
        "dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)]",
        // animations
        "data-[state=open]:animate-in data-[state=closed]:animate-out",
        "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
        "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
        "data-[side=bottom]:slide-in-from-top-1",
        "data-[side=top]:slide-in-from-bottom-1",
        "data-[side=left]:slide-in-from-right-1",
        "data-[side=right]:slide-in-from-left-1",
        "origin-[--radix-select-content-transform-origin]",
        // popper offset
        position === "popper" && [
          "data-[side=bottom]:translate-y-1.5",
          "data-[side=top]:-translate-y-1.5",
          "data-[side=left]:-translate-x-1.5",
          "data-[side=right]:translate-x-1.5",
        ],
        // max height
        "max-h-[--radix-select-content-available-height] overflow-y-auto",
        className
      )}
      {...props}
    >
      <SelectScrollUpButton />
      <SelectPrimitive.Viewport
        className={cn(
          "p-1.5",
          position === "popper" &&
            "h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)]"
        )}
      >
        {children}
      </SelectPrimitive.Viewport>
      <SelectScrollDownButton />
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
))
SelectContent.displayName = SelectPrimitive.Content.displayName

/* ── Label ── */
const SelectLabel = React.forwardRef(({ className, ...props }, ref) => (
  <SelectPrimitive.Label
    ref={ref}
    className={cn(
      "px-3 py-1.5 text-[11px] font-semibold uppercase tracking-widest",
      "text-[#7c7269] dark:text-[#8a8278]",
      className
    )}
    {...props}
  />
))
SelectLabel.displayName = SelectPrimitive.Label.displayName

/* ── Item ── */
const SelectItem = React.forwardRef(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      // layout
      "relative flex w-full cursor-pointer select-none items-center",
      "rounded-lg px-3 py-2 pl-8",
      // text
      "text-[13px] text-[#1a1816] dark:text-[#f0ede6]",
      // hover / focus
      "outline-none",
      "focus:bg-black/[0.05] dark:focus:bg-white/[0.06]",
      "focus:text-[#1a1816] dark:focus:text-[#f0ede6]",
      // selected highlight
      "data-[state=checked]:text-[#d97757] data-[state=checked]:font-medium",
      // disabled
      "data-[disabled]:pointer-events-none data-[disabled]:opacity-40",
      "transition-colors duration-100",
      className
    )}
    {...props}
  >
    {/* Check mark */}
    <span className="absolute left-2.5 flex h-3.5 w-3.5 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="w-3.5 h-3.5 text-[#d97757]" />
      </SelectPrimitive.ItemIndicator>
    </span>
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
))
SelectItem.displayName = SelectPrimitive.Item.displayName

/* ── Separator ── */
const SelectSeparator = React.forwardRef(({ className, ...props }, ref) => (
  <SelectPrimitive.Separator
    ref={ref}
    className={cn(
      "-mx-1 my-1 h-px",
      "bg-black/[0.06] dark:bg-white/[0.05]",
      className
    )}
    {...props}
  />
))
SelectSeparator.displayName = SelectPrimitive.Separator.displayName

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
}