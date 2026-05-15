import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A20Skeleton } from '../_sections/a20-skeleton';

export default function DesignSystemSkeletonPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A20Skeleton />
      </main>
    </div>
  );
}
