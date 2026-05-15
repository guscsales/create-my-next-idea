import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A13Cards } from '../_sections/a13-cards';

export default function DesignSystemCardsPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A13Cards />
      </main>
    </div>
  );
}
