
"use client";

import { useContext } from "react";
import { CustomerAuthContext } from "../CustomerAuthProvider";

export function useCustomerAuth() {
    const context = useContext(CustomerAuthContext);

    if (!context) {
        throw new Error(
            "useCustomerAuth must be used inside CustomerAuthProvider."
        );
    }

    return context;
}
