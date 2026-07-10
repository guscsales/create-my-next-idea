import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A15Accordion } from '../_sections/a15-accordion';

export default function DesignSystemAccordionPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A15Accordion />
      </main>
    </div>
  );
}
