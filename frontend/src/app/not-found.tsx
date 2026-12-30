import type { Metadata } from 'next';
import { RouteStateScreen } from '@/components/route-state/RouteStateScreen';

// Without this the tab and history show the site's generic title for a 404.
export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
    return (
        <RouteStateScreen
            title="Page not found"
            description="The page you are looking for does not exist or may have moved. Please return home and continue exploring Acredia."
            secondaryActionLabel="Back to home"
            variant="not-found"
        />
    );
}
