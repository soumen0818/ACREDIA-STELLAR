import type { ReactNode } from 'react';

interface ConsoleFrameProps {
    sidebar: ReactNode;
    mobileHeader: ReactNode;
    mobileDrawer?: ReactNode;
    children: ReactNode;
}

/** Shared geometry for the console and its full-page loading state. */
export function ConsoleFrame({ sidebar, mobileHeader, mobileDrawer, children }: ConsoleFrameProps) {
    return (
        <div className="min-h-dvh bg-secondary/30">
            <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-border bg-background lg:block">
                {sidebar}
            </aside>
            {mobileDrawer}
            <div className="lg:pl-64">
                <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-xl lg:hidden">
                    {mobileHeader}
                </header>
                <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
                    {children}
                </main>
            </div>
        </div>
    );
}
