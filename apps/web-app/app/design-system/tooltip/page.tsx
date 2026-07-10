import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A08Tooltip } from '../_sections/a08-tooltip';

export default function DesignSystemTooltipPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A08Tooltip />
      </main>
    </div>
  );
}
