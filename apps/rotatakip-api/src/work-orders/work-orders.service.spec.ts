import { ConflictException, ForbiddenException } from '@nestjs/common';
import { WorkOrdersService } from './work-orders.service';

const createInput = () => ({
  code: 'TM-EF-132201',
  title: 'Saha kontrolü',
  description: 'Rutin saha kontrolü yapılacak.',
  operator: 'turkcell_mobile' as const,
  workType: 'site_inspection' as const,
  region: 'Marmara',
  province: 'İstanbul',
  siteId: 'site_1',
  mapPinCode: 'PIN-132201',
  address: 'Kadıköy, İstanbul',
  latitude: 40.9927,
  longitude: 29.0277,
  createdBy: 'manager_1',
});

describe('WorkOrdersService', () => {
  let service: WorkOrdersService;

  beforeEach(() => {
    service = new WorkOrdersService();
  });

  it('creates a pending work order', () => {
    const workOrder = service.create(createInput());

    expect(workOrder.status).toBe('pending');
    expect(workOrder.requiredPersonnelCount).toBe(1);
  });

  it('allows a pending work order to be claimed', () => {
    const workOrder = service.create(createInput());
    const claimed = service.claim(workOrder.id, { personnelId: 'personnel_1' });

    expect(claimed.status).toBe('accepted');
    expect(claimed.currentPersonnelId).toBe('personnel_1');
  });

  it('prevents a person from claiming two active work orders', () => {
    const first = service.create(createInput());
    const second = service.create({ ...createInput(), code: 'TM-EF-132202' });
    service.claim(first.id, { personnelId: 'personnel_1' });

    expect(() => service.claim(second.id, { personnelId: 'personnel_1' })).toThrow(
      ConflictException,
    );
  });

  it('returns a paused job to the pending pool and releases its person', () => {
    const workOrder = service.create(createInput());
    service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const paused = service.updateStatus(workOrder.id, { status: 'paused' }, {
      id: 'user_1', email: 'personnel@example.com', role: 'personnel', personnelId: 'personnel_1',
    });

    expect(paused.status).toBe('paused');
    expect(paused.currentPersonnelId).toBeUndefined();
    expect(paused.assignments[0].releaseReason).toBe('paused');
  });

  it('prevents personnel from updating another persons work order', () => {
    const workOrder = service.create(createInput());
    service.claim(workOrder.id, { personnelId: 'personnel_1' });

    expect(() => service.updateStatus(workOrder.id, { status: 'en_route' }, {
      id: 'user_2', email: 'other@example.com', role: 'personnel', personnelId: 'personnel_2',
    })).toThrow(ForbiddenException);
  });

  it('requires an active person to reapprove an edited work order', () => {
    const workOrder = service.create(createInput());
    service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const manager = {
      id: 'manager_1', email: 'manager@example.com', role: 'province_manager' as const,
      region: 'Marmara', province: 'İstanbul',
    };

    const updated = service.update(workOrder.id, { title: 'Güncellenmiş saha kontrolü' }, manager);

    expect(updated.requiresReapproval).toBe(true);
    expect(updated.auditTrail.at(-1)?.action).toBe('updated');
    const resolved = service.respondToReapproval(workOrder.id, { approved: false }, {
      id: 'user_1', email: 'personnel@example.com', role: 'personnel', personnelId: 'personnel_1',
    });
    expect(resolved.status).toBe('pending');
    expect(resolved.currentPersonnelId).toBeUndefined();
    expect(resolved.auditTrail.at(-1)?.action).toBe('reapproval_rejected');
  });

  it('does not expose a work order outside the users geographic scope', () => {
    const workOrder = service.create(createInput());

    expect(() => service.findOne(workOrder.id, {
      id: 'manager_2', email: 'outside@example.com', role: 'province_manager',
      region: 'Ege', province: 'İzmir',
    })).toThrow(ForbiddenException);
  });
});
