"use client";

import * as React from "react";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RainbowKitProvider,
  darkTheme,
  lightTheme,
} from "@rainbow-me/rainbowkit";
import { ThemeProvider, useTheme } from "next-themes";
import { wagmiConfig } from "@/lib/wagmi";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      refetchOnWindowFocus: false,
    },
  },
});

function RKShell({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  return (
    <RainbowKitProvider
      modalSize="compact"
      theme={
        isDark
          ? darkTheme({
              accentColor: "#D4AC7B",
              accentColorForeground: "#0E0E0C",
              borderRadius: "small",
              fontStack: "system",
            })
          : lightTheme({
              accentColor: "#0E0E0C",
              accentColorForeground: "#F5F1E8",
              borderRadius: "small",
              fontStack: "system",
            })
      }
    >
      {children}
    </RainbowKitProvider>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
    >
      <WagmiProvider config={wagmiConfig}>
        <QueryClientProvider client={queryClient}>
          <RKShell>{children}</RKShell>
        </QueryClientProvider>
      </WagmiProvider>
    </ThemeProvider>
  );
}
