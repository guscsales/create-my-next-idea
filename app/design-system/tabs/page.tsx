import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A10Tabs } from '../_sections/a10-tabs';

export default function DesignSystemTabsPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A10Tabs />
      </main>
    </div>
  );
}
