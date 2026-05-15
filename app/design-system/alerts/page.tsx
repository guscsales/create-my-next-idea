import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A14Alerts } from '../_sections/a14-alerts';

export default function DesignSystemAlertsPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A14Alerts />
      </main>
    </div>
  );
}
