import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A05Composite } from '../_sections/a05-composite';
import { A05InputSwitcher } from '../_sections/a05-input-switcher';
import { A05Inputs } from '../_sections/a05-inputs';
import { A05Pickers } from '../_sections/a05-pickers';
import { A05Selection } from '../_sections/a05-selection';
import { A05SelectionCards } from '../_sections/a05-selection-cards';
import { A05Uploads } from '../_sections/a05-uploads';

export default function DesignSystemFormControlsPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A05Inputs />
        <A05Pickers />
        <A05Selection />
        <A05SelectionCards />
        <A05Composite />
        <A05InputSwitcher />
        <A05Uploads />
      </main>
    </div>
  );
}
