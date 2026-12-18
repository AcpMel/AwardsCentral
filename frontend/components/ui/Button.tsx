"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "subtle" | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    function Button(
        {
            variant,
            size,
            className = "",
            ...props
        },
        ref,
    ) {
        return (
            <button
                ref={ref}
                className={`acp-button ${variant ? `acp-button--${variant}` : ""} ${size ? `acp-button--${size}` : ""} ${className}`.trim()}
                {...props}
            />
        );
    },
);

export default Button;
