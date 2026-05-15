import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A06Badges } from '../_sections/a06-badges';

export default function DesignSystemBadgesPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A06Badges />
      </main>
    </div>
  );
}
