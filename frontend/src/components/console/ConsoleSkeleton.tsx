import { ConsoleFrame } from '@/components/console/ConsoleFrame';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface ConsoleSkeletonProps {
    /** Include the frame before the signed-in console shell can render. */
    withShell?: boolean;
    /** The page may already have a visible heading while its body loads. */
    hideHeading?: boolean;
}

export function ConsoleSkeleton({ withShell = false, hideHeading = false }: ConsoleSkeletonProps) {
    const content = (
        <>
            <p role="status" className="sr-only">Loading console</p>
            <div aria-hidden="true">
                {!hideHeading && (
                    <div className="mb-8">
                        <Skeleton className="h-8 w-48 bg-accent sm:h-9 sm:w-60" />
                        <Skeleton className="mt-1.5 h-6 w-3/4 max-w-72 bg-accent" />
                    </div>
                )}
                <div className="space-y-6">
                    <Card className="gap-5 p-6">
                        <Skeleton className="h-6 w-40" />
                        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                            {[0, 1, 2].map((field) => (
                                <div key={field} className="space-y-2">
                                    <Skeleton className="h-4 w-16" />
                                    <Skeleton className="h-5 w-28 max-w-full" />
                                </div>
                            ))}
                        </div>
                    </Card>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {[0, 1].map((card) => (
                            <Card key={card} className="gap-3 p-6">
                                <Skeleton className="h-9 w-9 rounded-lg" />
                                <Skeleton className="h-5 w-36 max-w-full" />
                                <Skeleton className="h-4 w-3/4" />
                            </Card>
                        ))}
                    </div>
                </div>
            </div>
        </>
    );

    if (!withShell) return content;

    return (
        <ConsoleFrame
            sidebar={
                <div aria-hidden="true" className="flex h-full flex-col">
                    <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-border px-5">
                        <Skeleton className="h-8 w-8" />
                        <Skeleton className="h-5 w-20" />
                        <Skeleton className="h-4 w-12 rounded-full" />
                    </div>
                    <div className="flex-1 space-y-1 overflow-hidden p-3">
                        {[0, 1, 2, 3, 4, 5].map((item) => (
                            <div key={item} className="flex items-start gap-3 px-3 py-2.5">
                                <Skeleton className="mt-0.5 h-[18px] w-[18px]" />
                                <div className="space-y-1">
                                    <Skeleton className="h-4 w-24" />
                                    <Skeleton className="h-3 w-32" />
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="shrink-0 space-y-3 border-t border-border p-3">
                        <Skeleton className="h-4 w-28" />
                        <Skeleton className="h-9 w-full" />
                        <Skeleton className="h-8 w-24" />
                    </div>
                </div>
            }
            mobileHeader={
                <div aria-hidden="true" className="flex items-center gap-3">
                    <Skeleton className="h-8 w-9" />
                    <Skeleton className="h-7 w-7" />
                    <Skeleton className="h-5 w-16" />
                    <Skeleton className="h-4 w-12 rounded-full" />
                </div>
            }
        >
            {content}
        </ConsoleFrame>
    );
}
