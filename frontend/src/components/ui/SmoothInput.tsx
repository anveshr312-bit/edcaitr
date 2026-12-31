"use client";

import React, { type ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

const inputWrapperClassName = cn(
  "relative w-full rounded-xl border border-border/60 bg-background/80 p-3 transition-all",
  "focus-within:border-[#C01E30]/70 focus-within:ring-2 focus-within:ring-[#C01E30]/20"
);

const inputClassName =
  "w-full bg-transparent outline-none placeholder:text-muted-foreground/50 text-foreground font-medium caret-[#C01E30]";

export type SmoothInputType = "text" | "password" | "email" | "url" | "tel" | "date";

export interface SmoothInputProps extends Omit<ComponentPropsWithoutRef<"input">, "type"> {
  type?: SmoothInputType;
  wrapperClassName?: string;
  fontSize?: number;
}

export const SmoothInput = ({
  className,
  wrapperClassName,
  type = "text",
  style,
  fontSize = 14,
  ...props
}: SmoothInputProps) => {
  return (
    <div className={cn(inputWrapperClassName, wrapperClassName)}>
      <input
        {...props}
        type={type}
        className={cn(inputClassName, className)}
        style={{ fontSize, ...style }}
      />
    </div>
  );
};

export default SmoothInput;
