"use client"

import * as React from "react"
import { cn } from "cn"
import { Tabs as TabsPrimitive } from "radix-ui"

import { RubberSegment, segmentChoice, segmentRow } from "@/components/react-bits/rubber-segment"

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-[orientation=horizontal]:flex-col",
        className
      )}
      {...props}
    />
  )
}

/**
 * Radix focuses a pressed tab by script, and the browser then draws the outline as for the keyboard. This comes first and says that
 * it is not needed.
 */
function focusWithoutOutline(event: React.MouseEvent<HTMLElement>) {
  const options: FocusOptions & { focusVisible: boolean } = { focusVisible: false }
  if (event.button === 0 && !event.ctrlKey) event.currentTarget.focus(options)
}

/** The tabs, with the thumb of RubberSegment. `value` and `onValueChange` are those of Tabs. */
function TabsList({
  tabs,
  value,
  onValueChange,
  className,
  ...props
}: Omit<React.ComponentProps<typeof TabsPrimitive.List>, "children"> & {
  tabs: { value: string; label: React.ReactNode }[]
  value: string
  onValueChange: (value: string) => void
}) {
  return (
    <RubberSegment
      labels={tabs.map((tab) => tab.label)}
      index={tabs.findIndex((tab) => tab.value === value)}
      onSelect={(index) => onValueChange(tabs[index]!.value)}
      className={className}
    >
      <TabsPrimitive.List data-slot="tabs-list" className={segmentRow} {...props}>
        {tabs.map((tab) => (
          <TabsPrimitive.Trigger
            key={tab.value}
            value={tab.value}
            data-slot="tabs-trigger"
            onMouseDown={focusWithoutOutline}
            className={cn(segmentChoice, "data-[state=active]:cursor-grab")}
          >
            {tab.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
    </RubberSegment>
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsContent }
