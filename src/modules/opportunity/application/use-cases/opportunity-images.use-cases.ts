import type { Clock } from '../../../../shared/application/clock.port.js';
import type { Actor } from '../../../../shared/domain/actor.js';
import { ValidationError } from '../../../../shared/domain/application-error.js';
import {
  IMAGE_FORMATS,
  IMAGE_MAX_BYTES,
  type ImageKind,
} from '../../domain/opportunity.js';
import type { OpportunityAccess } from '../opportunity-access.js';
import type {
  OpportunityPresenter,
  OpportunityView,
} from '../opportunity-presenter.js';
import type {
  OpportunityImageStoragePort,
  SignedUpload,
  UploadedImage,
} from '../ports/opportunity-image-storage.port.js';
import type { OpportunityRepositoryPort } from '../ports/opportunity.repository.port.js';

/** Step 1: a signature for the browser to upload straight to storage. */
export class RequestImageUpload {
  constructor(
    private readonly access: OpportunityAccess,
    private readonly storage: OpportunityImageStoragePort,
    private readonly clock: Clock,
  ) {}

  async execute(
    actor: Actor,
    id: string,
    kind: ImageKind,
  ): Promise<SignedUpload> {
    const opportunity = await this.access.owned(actor, id);
    opportunity.assertCanAddImage(kind, this.clock.now());
    return this.storage.signUpload({ opportunityId: id, kind });
  }
}

function isAllowed(upload: UploadedImage): boolean {
  return (
    (IMAGE_FORMATS as readonly string[]).includes(upload.format) &&
    upload.bytes <= IMAGE_MAX_BYTES
  );
}

/**
 * Step 2: the uploaded file is checked before it becomes part of the
 * opportunity. A file that breaks the rules is deleted from storage.
 */
export class ConfirmImage {
  constructor(
    private readonly opportunities: OpportunityRepositoryPort,
    private readonly access: OpportunityAccess,
    private readonly storage: OpportunityImageStoragePort,
    private readonly presenter: OpportunityPresenter,
    private readonly clock: Clock,
  ) {}

  async execute(
    actor: Actor,
    id: string,
    input: { kind: ImageKind; publicId: string },
  ): Promise<OpportunityView> {
    const now = this.clock.now();
    const opportunity = await this.access.owned(actor, id);
    opportunity.assertCanAddImage(input.kind, now);

    const upload = await this.storage.findUpload({
      opportunityId: id,
      publicId: input.publicId,
    });
    if (!upload || !isAllowed(upload)) {
      if (upload) await this.storage.delete(upload.publicId);
      throw new ValidationError([
        {
          field: 'publicId',
          message: `Must be a JPG, PNG or WebP image of up to 5 MB uploaded for this opportunity`,
        },
      ]);
    }

    const replaced = opportunity.addImage(
      { id: crypto.randomUUID(), kind: input.kind, publicId: upload.publicId },
      now,
    );
    await this.opportunities.update(opportunity);
    if (replaced) await this.deleteQuietly(replaced.publicId);
    return this.presenter.find(id, now);
  }

  /** The opportunity no longer points to it; a failed delete only leaves a file behind. */
  private async deleteQuietly(publicId: string): Promise<void> {
    try {
      await this.storage.delete(publicId);
    } catch {
      // Logged by the storage adapter.
    }
  }
}

export class RemoveImage {
  constructor(
    private readonly opportunities: OpportunityRepositoryPort,
    private readonly access: OpportunityAccess,
    private readonly storage: OpportunityImageStoragePort,
    private readonly presenter: OpportunityPresenter,
    private readonly clock: Clock,
  ) {}

  async execute(
    actor: Actor,
    id: string,
    imageId: string,
  ): Promise<OpportunityView> {
    const now = this.clock.now();
    const opportunity = await this.access.owned(actor, id);
    const removed = opportunity.removeImage(imageId, now);
    await this.opportunities.update(opportunity);
    try {
      await this.storage.delete(removed.publicId);
    } catch {
      // Logged by the storage adapter; the file is just left behind.
    }
    return this.presenter.find(id, now);
  }
}
