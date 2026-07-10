import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A16Utilities } from '../_sections/a16-utilities';

export default function DesignSystemUtilitiesPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A16Utilities />
      </main>
    </div>
  );
}
