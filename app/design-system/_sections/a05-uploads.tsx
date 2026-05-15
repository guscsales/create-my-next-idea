'use client';

import { ImageIcon, Trash2, UploadIcon } from 'lucide-react';
import {
  FileUpload,
  FileUploadDropzone,
  FileUploadItem,
  FileUploadItemDelete,
  FileUploadItemMetadata,
  FileUploadItemPreview,
  FileUploadList
} from '@/packages/ui/core-components/file-upload';
import { Section, SubSection } from '../_components/section';

const SAMPLE_FILE = new File(
  [new Uint8Array(2_516_582)],
  'cover-may-launch.png',
  {
    type: 'image/png'
  }
);

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-medium text-[0.75rem]/4 text-input-text">
      {children}
    </span>
  );
}

export function A05Uploads() {
  return (
    <Section
      artboard="A05.8"
      tier="Atomic"
      title="Uploads"
      description="input-file-upload.tsx · file-upload.tsx · drop-zone + selected"
    >
      <SubSection
        label="Uploads"
        caption="input-file-upload.tsx · file-upload.tsx · drop-zone + selected"
      >
        <div className="flex items-start gap-3.5">
          <div className="flex flex-1 min-w-0 flex-col gap-1.5">
            <FieldLabel>Cover image</FieldLabel>
            <FileUpload
              accept="image/png,image/jpeg"
              maxFiles={1}
              maxSize={5 * 1024 * 1024}
            >
              <FileUploadDropzone>
                <UploadIcon
                  className="size-5 text-muted-foreground"
                  strokeWidth={1.6}
                />
                <p className="font-medium text-[0.8125rem]/4 text-input-text">
                  Drop file or browse
                </p>
                <p className="text-[0.6875rem]/[0.875rem] text-muted-foreground">
                  PNG, JPG · up to 5MB
                </p>
              </FileUploadDropzone>
            </FileUpload>
          </div>

          <div className="flex flex-1 min-w-0 flex-col gap-1.5">
            <FieldLabel>Cover image</FieldLabel>
            <FileUpload
              accept="image/png,image/jpeg"
              maxFiles={1}
              maxSize={5 * 1024 * 1024}
              defaultValue={[SAMPLE_FILE]}
            >
              <FileUploadList className="gap-0">
                <FileUploadItem value={SAMPLE_FILE}>
                  <FileUploadItemPreview>
                    <ImageIcon className="text-foreground" />
                  </FileUploadItemPreview>
                  <FileUploadItemMetadata>
                    <span className="truncate font-medium text-[0.8125rem]/4 text-input-text">
                      cover-may-launch.png
                    </span>
                    <span className="truncate font-mono text-[0.6875rem]/[0.875rem] text-muted-foreground">
                      2.4 MB · uploaded
                    </span>
                  </FileUploadItemMetadata>
                  <FileUploadItemDelete asChild>
                    <button
                      type="button"
                      className="flex size-5 shrink-0 cursor-pointer items-center justify-center text-input-icon-static-fg hover:text-foreground"
                    >
                      <Trash2 className="size-3.5" />
                      <span className="sr-only">Remove</span>
                    </button>
                  </FileUploadItemDelete>
                </FileUploadItem>
              </FileUploadList>
            </FileUpload>
          </div>
        </div>
      </SubSection>
    </Section>
  );
}
