import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A11IdentityNav } from '../_sections/a11-identity-nav';

export default function DesignSystemIdentityNavPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A11IdentityNav />
      </main>
    </div>
  );
}
