import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A07Avatar } from '../_sections/a07-avatar';

export default function DesignSystemAvatarPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A07Avatar />
      </main>
    </div>
  );
}
