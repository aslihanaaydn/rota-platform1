import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { VehiclesService } from '../vehicles/vehicles.service';
import type { WorkOrder } from './work-order.types';
import { WorkOrdersService } from './work-orders.service';

const createInput = () => ({
  code: 'TM-EF-132201',
  title: 'Saha kontrolÃ¼',
  description: 'Rutin saha kontrolÃ¼ yapÄ±lacak.',
  operator: 'turkcell_mobile' as const,
  workType: 'site_inspection' as const,
  region: 'Marmara',
  province: 'Ä°stanbul',
  siteId: 'site_1',
  mapPinCode: 'PIN-132201',
  address: 'KadÄ±kÃ¶y, Ä°stanbul',
  latitude: 40.9927,
  longitude: 29.0277,
  createdBy: 'manager_1',
});

const addCompletionEvidence = (
  workOrder: WorkOrder,
  includeCustomerApproval = false,
) => {
  const createdAt = new Date().toISOString();
  workOrder.artifacts.push({
    id: `completion-${workOrder.id}`,
    kind: 'completion_report',
    title: 'Completion report',
    fileName: 'completion.pdf',
    mimeType: 'application/pdf',
    fileSize: 128,
    uploadedById: 'user_1',
    createdAt,
  });
  if (!includeCustomerApproval) return;
  workOrder.artifacts.push({
    id: `customer-approval-${workOrder.id}`,
    kind: 'customer_approval_photo',
    title: 'Customer approval',
    fileName: 'customer-approval.png',
    mimeType: 'image/png',
    fileSize: 128,
    uploadedById: 'user_1',
    createdAt,
  });
  workOrder.customerApprovalName = 'Saha yetkilisi';
  workOrder.customerApprovalAt = createdAt;
};

describe('WorkOrdersService', () => {
  let service: WorkOrdersService;
  let vehiclesService: VehiclesService;

  beforeEach(() => {
    vehiclesService = new VehiclesService();
    service = new WorkOrdersService(vehiclesService);
  });

  it('creates a pending work order', async () => {
    const workOrder = await service.create(createInput());

    expect(workOrder.status).toBe('pending');
    expect(workOrder.requiredPersonnelCount).toBe(1);
  });

  it('adds mandatory safety and team driver rules to vehicle work', async () => {
    const workOrder = await service.create({
      ...createInput(),
      workType: 'fault_response',
      vehicleRequired: true,
      qualificationRequirements: [
        {
          code: 'YUKSEKTE-CALISMA',
          title: 'Yuksekte calisma',
          scope: 'every_member',
        },
      ],
    });

    expect(workOrder.qualificationRequirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'ISG-TEMEL', scope: 'every_member' }),
        expect.objectContaining({
          code: 'ELEKTRIK-GUVENLIK',
          scope: 'at_least_one',
        }),
        expect.objectContaining({ code: 'EHLIYET-B', scope: 'at_least_one' }),
        expect.objectContaining({
          code: 'YUKSEKTE-CALISMA',
          scope: 'every_member',
        }),
      ]),
    );
  });

  it('classifies work orders approaching their SLA deadline', async () => {
    const plannedStartAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const targetCompletionAt = new Date(
      Date.now() + 3 * 60 * 60 * 1000,
    ).toISOString();

    const workOrder = await service.create({
      ...createInput(),
      plannedStartAt,
      targetCompletionAt,
    });

    expect(workOrder).toMatchObject({
      plannedStartAt,
      targetCompletionAt,
      slaStatus: 'approaching',
    });
    expect(workOrder.minutesUntilDeadline).toBeGreaterThan(0);
  });

  it('marks an unstarted work order overdue after its planned start', async () => {
    const workOrder = await service.create({
      ...createInput(),
      plannedStartAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      targetCompletionAt: new Date(
        Date.now() + 2 * 60 * 60 * 1000,
      ).toISOString(),
    });

    expect(workOrder.slaStatus).toBe('overdue');
  });

  it('marks a work order breached after its target completion time', async () => {
    const workOrder = await service.create({
      ...createInput(),
      plannedStartAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
      targetCompletionAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    });

    expect(workOrder.slaStatus).toBe('breached');
    expect(workOrder.minutesUntilDeadline).toBeLessThan(0);
  });

  it('rejects an SLA target that is not later than its planned start', async () => {
    const plannedStartAt = new Date(
      Date.now() + 2 * 60 * 60 * 1000,
    ).toISOString();

    await expect(
      service.create({
        ...createInput(),
        plannedStartAt,
        targetCompletionAt: plannedStartAt,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('creates multi-person work orders with an explicit staffing target', async () => {
    await expect(
      service.create({ ...createInput(), requiredPersonnelCount: 2 }),
    ).resolves.toMatchObject({
      requiredPersonnelCount: 2,
      assignedPersonnelCount: 0,
      staffingComplete: false,
    });
  });

  it('waits for the required personnel count before accepting the work', async () => {
    const workOrder = await service.create({
      ...createInput(),
      requiredPersonnelCount: 2,
    });

    const firstClaim = await service.claim(workOrder.id, {
      personnelId: 'personnel_1',
    });
    expect(firstClaim).toMatchObject({
      status: 'staffing',
      assignedPersonnelCount: 1,
      staffingComplete: false,
      activePersonnelIds: ['personnel_1'],
    });

    const completedTeam = await service.claim(workOrder.id, {
      personnelId: 'personnel_2',
    });
    expect(completedTeam).toMatchObject({
      status: 'accepted',
      assignedPersonnelCount: 2,
      staffingComplete: true,
      activePersonnelIds: ['personnel_1', 'personnel_2'],
    });
  });

  it('limits a new work order to its personal candidate list', async () => {
    const workOrder = await service.create({
      ...createInput(),
      candidatePersonnelIds: ['personnel_1'],
    });

    await expect(
      service.claim(workOrder.id, { personnelId: 'personnel_2' }),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.claim(workOrder.id, { personnelId: 'personnel_1' }),
    ).resolves.toMatchObject({ status: 'accepted' });
  });

  it('lets personnel withdraw safely before the team is complete', async () => {
    const workOrder = await service.create({
      ...createInput(),
      requiredPersonnelCount: 2,
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });

    const withdrawn = await service.withdraw(workOrder.id, {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel',
      personnelId: 'personnel_1',
      region: createInput().region,
      province: createInput().province,
    });

    expect(withdrawn).toMatchObject({
      status: 'pending',
      assignedPersonnelCount: 0,
      staffingComplete: false,
      activePersonnelIds: [],
    });
    expect(withdrawn.assignments[0]).toMatchObject({
      releaseReason: 'withdrawn',
    });
  });

  it('does not let a partially staffed team start field progress', async () => {
    const workOrder = await service.create({
      ...createInput(),
      requiredPersonnelCount: 2,
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });

    await expect(
      service.updateStatus(
        workOrder.id,
        { status: 'en_route' },
        {
          id: 'user_1',
          email: 'personnel@example.com',
          role: 'personnel',
          personnelId: 'personnel_1',
        },
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('lets any accepted team member advance the shared work progress', async () => {
    const workOrder = await service.create({
      ...createInput(),
      requiredPersonnelCount: 2,
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    await service.claim(workOrder.id, { personnelId: 'personnel_2' });
    const first = {
      id: 'user_1',
      email: 'first@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
    };
    const firstDeparted = await service.updateStatus(
      workOrder.id,
      { status: 'en_route' },
      first,
    );
    expect(firstDeparted.status).toBe('en_route');
    expect(firstDeparted.enRouteAt).toEqual(expect.any(String));
    expect(firstDeparted.assignments).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          personnelId: 'personnel_1',
          progressStatus: 'en_route',
        }),
        expect.objectContaining({
          personnelId: 'personnel_2',
          progressStatus: 'en_route',
        }),
      ]),
    );
    expect(
      firstDeparted.assignments.find(
        (assignment) => assignment.personnelId === 'personnel_1',
      ),
    ).toMatchObject({ enRouteAt: expect.any(String) });

    const firstArrived = await service.updateStatus(
      workOrder.id,
      { status: 'on_site' },
      first,
    );
    expect(firstArrived.status).toBe('on_site');
    addCompletionEvidence(workOrder);
    const firstCompleted = await service.updateStatus(
      workOrder.id,
      { status: 'completed_pending_approval' },
      first,
    );
    const completedAssignment = firstCompleted.assignments.find(
      (assignment) => assignment.personnelId === 'personnel_1',
    );
    expect(completedAssignment).toMatchObject({
      onSiteAt: expect.any(String),
      completionReportedAt: expect.any(String),
      billableSeconds: expect.any(Number),
    });
    expect(completedAssignment?.billableSeconds).toBeGreaterThanOrEqual(0);
    expect(firstCompleted.activePersonnelIds).toEqual([]);
    expect(firstCompleted.status).toBe('completed_pending_approval');
  });

  it('keeps one shared vehicle on a multi-person work order', async () => {
    const firstVehicle = await vehiclesService.create({
      plate: '34 RTA 201',
      model: 'Ford Transit',
      region: 'Marmara',
      province: createInput().province,
    });
    const workOrder = await service.create({
      ...createInput(),
      requiredPersonnelCount: 2,
      vehicleRequired: true,
      eligibleVehicleIds: [firstVehicle.id],
    });
    const secondVehicle = await vehiclesService.create({
      plate: '34 RTA 202',
      model: 'Renault Master',
      region: 'Marmara',
      province: createInput().province,
    });

    await service.claim(workOrder.id, {
      personnelId: 'personnel_1',
      vehicleId: firstVehicle.id,
    });
    const claimed = await service.claim(workOrder.id, {
      personnelId: 'personnel_2',
    });

    expect(claimed.activeVehicleIds).toEqual([firstVehicle.id]);
    await expect(
      vehiclesService.findOne(firstVehicle.id),
    ).resolves.toMatchObject({
      claimedByPersonnelId: 'personnel_1',
      currentWorkOrderId: workOrder.id,
    });
    await expect(
      vehiclesService.findOne(secondVehicle.id),
    ).resolves.toMatchObject({
      status: 'available',
    });
  });

  it('rejects a vehicle outside the work-order eligible list', async () => {
    const eligible = await vehiclesService.create({
      plate: '34 RTA 211',
      model: 'Ford Transit',
      region: 'Marmara',
      province: createInput().province,
    });
    const other = await vehiclesService.create({
      plate: '34 RTA 212',
      model: 'Renault Master',
      region: 'Marmara',
      province: createInput().province,
    });
    const workOrder = await service.create({
      ...createInput(),
      vehicleRequired: true,
      eligibleVehicleIds: [eligible.id],
    });

    await expect(
      service.claim(workOrder.id, {
        personnelId: 'personnel_1',
        vehicleId: other.id,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects vehicle selection when management did not mark it eligible', async () => {
    const vehicle = await vehiclesService.create({
      plate: '34 RTA 213',
      model: 'Fiat Doblo',
      region: 'Marmara',
      province: createInput().province,
    });
    const workOrder = await service.create({
      ...createInput(),
      vehicleRequired: false,
      eligibleVehicleIds: [],
    });

    await expect(
      service.claim(workOrder.id, {
        personnelId: 'personnel_1',
        vehicleId: vehicle.id,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows a pending work order to be claimed', async () => {
    const workOrder = await service.create(createInput());
    const claimed = await service.claim(workOrder.id, {
      personnelId: 'personnel_1',
    });

    expect(claimed.status).toBe('accepted');
    expect(claimed.currentPersonnelId).toBe('personnel_1');
  });

  it('hides a declined work order from that person but keeps it available to others', async () => {
    const workOrder = await service.create(createInput());
    const decliningPersonnel = {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
      region: createInput().region,
      province: createInput().province,
    };

    const declined = await service.decline(workOrder.id, decliningPersonnel);

    expect(declined.declinedPersonnelIds).toContain('personnel_1');
    await expect(service.findPending(decliningPersonnel)).resolves.toEqual([]);
    await expect(
      service.findPending({
        ...decliningPersonnel,
        id: 'user_2',
        email: 'other-personnel@example.com',
        personnelId: 'personnel_2',
      }),
    ).resolves.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: workOrder.id })]),
    );
  });

  it('claims a vehicle together with a vehicle-required work order', async () => {
    const vehicle = await vehiclesService.create({
      plate: '34 RTA 101',
      model: 'Ford Transit',
      region: 'Marmara',
      province: 'Ä°stanbul',
    });
    const workOrder = await service.create({
      ...createInput(),
      vehicleRequired: true,
      eligibleVehicleIds: [vehicle.id],
    });

    await service.claim(workOrder.id, {
      personnelId: 'personnel_1',
      vehicleId: vehicle.id,
    });

    expect(await vehiclesService.findOne(vehicle.id)).toMatchObject({
      status: 'assigned',
      claimedByPersonnelId: 'personnel_1',
      currentWorkOrderId: workOrder.id,
    });
  });

  it('rejects a vehicle-required work order without a vehicle', async () => {
    const workOrder = await service.create({
      ...createInput(),
      vehicleRequired: true,
    });

    await expect(
      service.claim(workOrder.id, { personnelId: 'personnel_1' }),
    ).rejects.toThrow('This work order requires an available vehicle.');
  });

  it('prevents a person from claiming two active work orders', async () => {
    const first = await service.create(createInput());
    const second = await service.create({
      ...createInput(),
      code: 'TM-EF-132202',
    });
    await service.claim(first.id, { personnelId: 'personnel_1' });

    await expect(
      service.claim(second.id, { personnelId: 'personnel_1' }),
    ).rejects.toThrow(ConflictException);
  });

  it('returns a paused job to the pending pool and releases its person', async () => {
    const workOrder = await service.create({
      ...createInput(),
      candidatePersonnelIds: ['personnel_1'],
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const paused = await service.updateStatus(
      workOrder.id,
      { status: 'paused' },
      {
        id: 'user_1',
        email: 'personnel@example.com',
        role: 'personnel',
        personnelId: 'personnel_1',
      },
    );

    expect(paused.status).toBe('paused');
    expect(paused.currentPersonnelId).toBeUndefined();
    expect(paused.assignments[0].releaseReason).toBe('paused');
    expect(paused.candidates[0]).toMatchObject({
      personnelId: 'personnel_1',
      status: 'pending',
    });
    await expect(
      service.findPending({
        id: 'user_1',
        email: 'personnel@example.com',
        role: 'personnel',
        personnelId: 'personnel_1',
        region: 'Marmara',
        province: createInput().province,
      }),
    ).resolves.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: paused.id })]),
    );
    await expect(
      service.claim(paused.id, { personnelId: 'personnel_1' }),
    ).resolves.toMatchObject({ status: 'accepted' });
  });

  it('releases a work vehicle when the work is completed', async () => {
    const vehicle = await vehiclesService.create({
      plate: '34 RTA 102',
      model: 'Renault Master',
      region: 'Marmara',
      province: createInput().province,
    });
    const first = await service.create({
      ...createInput(),
      vehicleRequired: true,
      eligibleVehicleIds: [vehicle.id],
    });
    const second = await service.create({
      ...createInput(),
      code: 'TM-EF-132202',
      vehicleRequired: true,
      eligibleVehicleIds: [vehicle.id],
    });
    const personnel = {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
    };

    await service.claim(first.id, {
      personnelId: personnel.personnelId,
      vehicleId: vehicle.id,
    });
    addCompletionEvidence(first);
    for (const status of [
      'en_route',
      'on_site',
      'completed_pending_approval',
    ] as const) {
      await service.updateStatus(first.id, { status }, personnel);
    }
    expect(await vehiclesService.findOne(vehicle.id)).toMatchObject({
      status: 'available',
    });
    await service.updateStatus(
      first.id,
      { status: 'completed' },
      {
        id: 'manager_1',
        email: 'manager@example.com',
        role: 'province_manager',
        region: 'Marmara',
        province: createInput().province,
      },
    );

    expect(await vehiclesService.findOne(vehicle.id)).toMatchObject({
      status: 'available',
    });
    await expect(
      service.claim(second.id, {
        personnelId: personnel.personnelId,
        vehicleId: vehicle.id,
      }),
    ).resolves.toMatchObject({ status: 'accepted' });
    expect(await vehiclesService.findOne(vehicle.id)).toMatchObject({
      status: 'assigned',
      claimedByPersonnelId: personnel.personnelId,
      currentWorkOrderId: second.id,
    });
  });

  it('prevents personnel from updating another persons work order', async () => {
    const workOrder = await service.create(createInput());
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });

    await expect(
      service.updateStatus(
        workOrder.id,
        { status: 'en_route' },
        {
          id: 'user_2',
          email: 'other@example.com',
          role: 'personnel',
          personnelId: 'personnel_2',
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('requires a manager to close a completed work order', async () => {
    const workOrder = await service.create(createInput());
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const personnel = {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
    };

    await service.updateStatus(workOrder.id, { status: 'en_route' }, personnel);
    await service.updateStatus(workOrder.id, { status: 'on_site' }, personnel);
    addCompletionEvidence(workOrder);
    const awaitingApproval = await service.updateStatus(
      workOrder.id,
      { status: 'completed_pending_approval' },
      personnel,
    );

    expect(awaitingApproval.status).toBe('completed_pending_approval');
    await expect(
      service.updateStatus(workOrder.id, { status: 'completed' }, personnel),
    ).rejects.toThrow(ForbiddenException);

    const completed = await service.updateStatus(
      workOrder.id,
      { status: 'completed' },
      {
        id: 'manager_1',
        email: 'manager@example.com',
        role: 'province_manager',
        region: 'Marmara',
        province: 'Ä°stanbul',
      },
    );
    expect(completed.status).toBe('completed');
  });

  it('requires an active person to reapprove an edited work order', async () => {
    const workOrder = await service.create(createInput());
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const manager = {
      id: 'manager_1',
      email: 'manager@example.com',
      role: 'province_manager' as const,
      region: 'Marmara',
      province: 'Ä°stanbul',
    };

    const updated = await service.update(
      workOrder.id,
      { title: 'GÃ¼ncellenmiÅŸ saha kontrolÃ¼' },
      manager,
    );

    expect(updated.requiresReapproval).toBe(true);
    expect(updated.auditTrail.at(-1)?.action).toBe('updated');
    const resolved = await service.respondToReapproval(
      workOrder.id,
      { approved: false },
      {
        id: 'user_1',
        email: 'personnel@example.com',
        role: 'personnel',
        personnelId: 'personnel_1',
      },
    );
    expect(resolved.status).toBe('pending');
    expect(resolved.currentPersonnelId).toBeUndefined();
    expect(resolved.auditTrail.at(-1)?.action).toBe('reapproval_rejected');
  });

  it('edits the candidate and eligible vehicle pools like the create flow', async () => {
    const firstVehicle = await vehiclesService.create({
      plate: '34 RTA 301',
      model: 'Ford Transit',
      region: createInput().region,
      province: createInput().province,
    });
    const secondVehicle = await vehiclesService.create({
      plate: '34 RTA 302',
      model: 'Renault Master',
      region: createInput().region,
      province: createInput().province,
    });
    const workOrder = await service.create({
      ...createInput(),
      candidatePersonnelIds: ['personnel_1', 'personnel_2'],
      eligibleVehicleIds: [firstVehicle.id],
    });

    const updated = await service.update(
      workOrder.id,
      {
        operator: 'vodafone_mobile',
        workType: 'fault_response',
        candidatePersonnelIds: ['personnel_2', 'personnel_3'],
        eligibleVehicleIds: [secondVehicle.id],
      },
      {
        id: 'manager_1',
        email: 'manager@example.com',
        role: 'province_manager',
        region: createInput().region,
        province: createInput().province,
      },
    );

    expect(updated).toMatchObject({
      operator: 'vodafone_mobile',
      workType: 'fault_response',
      eligibleVehicleIds: [secondVehicle.id],
    });
    expect(updated.candidates.map(({ personnelId }) => personnelId)).toEqual([
      'personnel_2',
      'personnel_3',
    ]);
    expect(updated.qualificationRequirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'ISG-TEMEL' }),
        expect.objectContaining({ code: 'ELEKTRIK-GUVENLIK' }),
      ]),
    );
  });

  it('keeps active personnel selected while allowing new candidates', async () => {
    const workOrder = await service.create({
      ...createInput(),
      requiredPersonnelCount: 2,
      candidatePersonnelIds: ['personnel_1', 'personnel_2'],
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const manager = {
      id: 'manager_1',
      email: 'manager@example.com',
      role: 'province_manager' as const,
      region: createInput().region,
      province: createInput().province,
    };

    const updated = await service.update(
      workOrder.id,
      { candidatePersonnelIds: ['personnel_1', 'personnel_3'] },
      manager,
    );
    expect(updated.candidates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          personnelId: 'personnel_1',
          status: 'accepted',
        }),
        expect.objectContaining({
          personnelId: 'personnel_3',
          status: 'pending',
        }),
      ]),
    );
    await expect(
      service.update(
        workOrder.id,
        { candidatePersonnelIds: ['personnel_2', 'personnel_3'] },
        manager,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('moves an active work order into and out of staffing when the team size changes', async () => {
    const workOrder = await service.create({
      ...createInput(),
      candidatePersonnelIds: ['personnel_1', 'personnel_2'],
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const manager = {
      id: 'manager_1',
      email: 'manager@example.com',
      role: 'province_manager' as const,
      region: createInput().region,
      province: createInput().province,
    };

    await expect(
      service.update(
        workOrder.id,
        {
          requiredPersonnelCount: 2,
          candidatePersonnelIds: ['personnel_1', 'personnel_2'],
        },
        manager,
      ),
    ).resolves.toMatchObject({
      requiredPersonnelCount: 2,
      status: 'staffing',
    });

    await expect(
      service.update(
        workOrder.id,
        {
          requiredPersonnelCount: 1,
          candidatePersonnelIds: ['personnel_1'],
        },
        manager,
      ),
    ).resolves.toMatchObject({
      requiredPersonnelCount: 1,
      status: 'accepted',
    });
  });

  it('keeps the active vehicle selected while editing eligible vehicles', async () => {
    const activeVehicle = await vehiclesService.create({
      plate: '34 RTA 303',
      model: 'Ford Transit',
      region: createInput().region,
      province: createInput().province,
    });
    const alternativeVehicle = await vehiclesService.create({
      plate: '34 RTA 304',
      model: 'Fiat Doblo',
      region: createInput().region,
      province: createInput().province,
    });
    const workOrder = await service.create({
      ...createInput(),
      vehicleRequired: true,
      eligibleVehicleIds: [activeVehicle.id],
    });
    await service.claim(workOrder.id, {
      personnelId: 'personnel_1',
      vehicleId: activeVehicle.id,
    });
    const manager = {
      id: 'manager_1',
      email: 'manager@example.com',
      role: 'province_manager' as const,
      region: createInput().region,
      province: createInput().province,
    };

    await expect(
      service.update(
        workOrder.id,
        { eligibleVehicleIds: [activeVehicle.id, alternativeVehicle.id] },
        manager,
      ),
    ).resolves.toMatchObject({
      eligibleVehicleIds: [activeVehicle.id, alternativeVehicle.id],
    });
    await expect(
      service.update(
        workOrder.id,
        { eligibleVehicleIds: [alternativeVehicle.id] },
        manager,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('only lets the creator or a higher authority edit and cancel work', async () => {
    const regionManager = {
      id: 'region_manager_1',
      email: 'region-manager@example.com',
      role: 'region_manager' as const,
      region: 'Marmara',
    };
    const provinceManager = {
      id: 'province_manager_1',
      email: 'province-manager@example.com',
      role: 'province_manager' as const,
      region: 'Marmara',
      province: createInput().province,
    };
    const superadmin = {
      id: 'superadmin_1',
      email: 'superadmin@example.com',
      role: 'superadmin' as const,
    };
    const workOrder = await service.create(
      { ...createInput(), createdBy: regionManager.id },
      regionManager,
    );

    await expect(
      service.update(
        workOrder.id,
        { title: 'Lower role edit' },
        provinceManager,
      ),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.updateStatus(
        workOrder.id,
        { status: 'cancelled' },
        provinceManager,
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.update(workOrder.id, { title: 'Higher role edit' }, superadmin),
    ).resolves.toMatchObject({ title: 'Higher role edit' });
    await expect(
      service.updateStatus(workOrder.id, { status: 'cancelled' }, superadmin),
    ).resolves.toMatchObject({ status: 'cancelled' });

    const otherSuperadmin = {
      ...superadmin,
      id: 'superadmin_2',
      email: 'other-superadmin@example.com',
    };
    const superadminWorkOrder = await service.create(
      { ...createInput(), createdBy: superadmin.id },
      superadmin,
    );
    await expect(
      service.update(
        superadminWorkOrder.id,
        { title: 'Superadmin override edit' },
        otherSuperadmin,
      ),
    ).resolves.toMatchObject({ title: 'Superadmin override edit' });
  });

  it('keeps the assigned vehicle when reapproval is rejected', async () => {
    const vehicle = await vehiclesService.create({
      plate: '34 RTA 103',
      model: 'Ford Transit',
      region: 'Marmara',
      province: createInput().province,
    });
    const workOrder = await service.create({
      ...createInput(),
      vehicleRequired: true,
      eligibleVehicleIds: [vehicle.id],
    });
    const personnel = {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
    };
    const manager = {
      id: 'manager_1',
      email: 'manager@example.com',
      role: 'province_manager' as const,
      region: 'Marmara',
      province: createInput().province,
    };

    await service.claim(workOrder.id, {
      personnelId: personnel.personnelId,
      vehicleId: vehicle.id,
    });
    await service.update(workOrder.id, { title: 'Updated title' }, manager);
    await service.respondToReapproval(
      workOrder.id,
      { approved: false },
      personnel,
    );

    expect(await vehiclesService.findOne(vehicle.id)).toMatchObject({
      status: 'assigned',
      claimedByPersonnelId: personnel.personnelId,
      currentWorkOrderId: workOrder.id,
    });
  });

  it('does not expose a work order outside the users geographic scope', async () => {
    const workOrder = await service.create(createInput());

    await expect(
      service.findOne(workOrder.id, {
        id: 'manager_2',
        email: 'outside@example.com',
        role: 'province_manager',
        region: 'Ege',
        province: 'Ä°zmir',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('limits field managers to work orders assigned to their site', async () => {
    const ownSite = await service.create(createInput());
    await service.create({
      ...createInput(),
      code: 'TM-EF-002',
      siteId: 'site_2',
    });

    const visible = await service.findAll(undefined, {
      id: 'field-manager',
      email: 'field-manager@example.com',
      role: 'field_manager',
      region: 'Marmara',
      province: 'Ä°stanbul',
      siteId: 'site_1',
    });

    expect(visible).toEqual([ownSite]);
    await expect(
      service.updateStatus(
        ownSite.id,
        { status: 'accepted' },
        {
          id: 'field-manager',
          email: 'field-manager@example.com',
          role: 'field_manager',
          region: 'Marmara',
          province: 'Ä°stanbul',
          siteId: 'site_1',
        },
      ),
    ).rejects.toThrow(ForbiddenException);

    const fieldManager = {
      id: 'field-manager',
      email: 'field-manager@example.com',
      role: 'field_manager' as const,
      region: 'Marmara',
      province: 'Ã„Â°stanbul',
      siteId: 'site_1',
      personnelId: 'field-manager-profile',
    };
    await expect(
      service.claim(
        ownSite.id,
        { personnelId: fieldManager.personnelId },
        fieldManager,
      ),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.update(
        ownSite.id,
        { title: 'Yetkisiz deÄŸiÅŸiklik' },
        fieldManager,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('only lets assigned personnel respond to reapproval', async () => {
    const workOrder = await service.create(createInput());
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    await service.update(
      workOrder.id,
      { title: 'GÃ¼ncellenmiÅŸ saha kontrolÃ¼' },
      {
        id: 'manager_1',
        email: 'manager@example.com',
        role: 'province_manager',
        region: 'Marmara',
        province: createInput().province,
      },
    );

    await expect(
      service.respondToReapproval(
        workOrder.id,
        { approved: true },
        {
          id: 'field-manager',
          email: 'field-manager@example.com',
          role: 'field_manager',
          personnelId: 'field-manager-profile',
          region: 'Marmara',
          province: createInput().province,
          siteId: 'site_1',
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('blocks completion until every required checklist item is complete', async () => {
    const workOrder = await service.create({
      ...createInput(),
      checklistItems: [
        { title: 'Enerji panosunu kontrol et', required: true },
        { title: 'Saha notunu ekle', required: false },
      ],
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const personnel = {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
    };
    await service.updateStatus(workOrder.id, { status: 'en_route' }, personnel);
    await service.updateStatus(workOrder.id, { status: 'on_site' }, personnel);

    await expect(
      service.updateStatus(
        workOrder.id,
        { status: 'completed_pending_approval' },
        personnel,
      ),
    ).rejects.toThrow(ConflictException);

    const updated = await service.updateChecklistItem(
      workOrder.id,
      workOrder.checklistItems[0].id,
      { completed: true },
      personnel,
    );
    expect(updated.checklistItems[0].completedAt).toEqual(expect.any(String));
    addCompletionEvidence(workOrder);
    await expect(
      service.updateStatus(
        workOrder.id,
        { status: 'completed_pending_approval' },
        personnel,
      ),
    ).resolves.toMatchObject({ status: 'completed_pending_approval' });
  });

  it('blocks site entry until required pre-start safety checks are complete', async () => {
    const workOrder = await service.create({
      ...createInput(),
      checklistItems: [
        {
          title: 'Kisisel koruyucu ekipmani kontrol et',
          required: true,
          stage: 'pre_start_safety',
        },
      ],
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const personnel = {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
    };

    await service.updateStatus(workOrder.id, { status: 'en_route' }, personnel);
    await expect(
      service.updateStatus(workOrder.id, { status: 'on_site' }, personnel),
    ).rejects.toThrow(ConflictException);

    await service.updateChecklistItem(
      workOrder.id,
      workOrder.checklistItems[0].id,
      { completed: true },
      personnel,
    );
    await expect(
      service.updateStatus(workOrder.id, { status: 'on_site' }, personnel),
    ).resolves.toMatchObject({
      status: 'on_site',
      safetyApprovedAt: expect.any(String),
      safetyApprovedById: personnel.id,
    });
  });

  it('requires customer approval evidence before management closes the work order', async () => {
    const workOrder = await service.create({
      ...createInput(),
      customerApprovalRequired: true,
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const personnel = {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
    };
    const manager = {
      id: 'manager_1',
      email: 'manager@example.com',
      role: 'province_manager' as const,
      region: 'Marmara',
      province: createInput().province,
    };

    await service.updateStatus(workOrder.id, { status: 'en_route' }, personnel);
    await service.updateStatus(workOrder.id, { status: 'on_site' }, personnel);
    addCompletionEvidence(workOrder);
    await expect(
      service.updateStatus(
        workOrder.id,
        { status: 'completed_pending_approval' },
        personnel,
      ),
    ).rejects.toThrow(ConflictException);

    addCompletionEvidence(workOrder, true);
    await expect(
      service.updateStatus(
        workOrder.id,
        { status: 'completed_pending_approval' },
        personnel,
      ),
    ).resolves.toMatchObject({ status: 'completed_pending_approval' });
    await expect(
      service.updateStatus(workOrder.id, { status: 'completed' }, manager),
    ).resolves.toMatchObject({ status: 'completed' });
  });

  it('requires an evidence note when the checklist item demands it', async () => {
    const workOrder = await service.create({
      ...createInput(),
      checklistItems: [
        {
          title: 'Güvenlik kontrolünü doğrula',
          required: true,
          evidenceRequired: true,
        },
      ],
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const personnel = {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
    };

    await expect(
      service.updateChecklistItem(
        workOrder.id,
        workOrder.checklistItems[0].id,
        { completed: true },
        personnel,
      ),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.updateChecklistItem(
        workOrder.id,
        workOrder.checklistItems[0].id,
        { completed: true, evidenceNote: 'Pano kapalı ve mühür sağlam.' },
        personnel,
      ),
    ).resolves.toMatchObject({
      checklistItems: [
        expect.objectContaining({
          evidenceNote: 'Pano kapalı ve mühür sağlam.',
        }),
      ],
    });
  });

  it('accepts a protected evidence file in place of an evidence note', async () => {
    const workOrder = await service.create({
      ...createInput(),
      checklistItems: [
        {
          title: 'Güvenlik fotoğrafını ekle',
          required: true,
          evidenceRequired: true,
        },
      ],
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });
    const personnel = {
      id: 'user_1',
      email: 'personnel@example.com',
      role: 'personnel' as const,
      personnelId: 'personnel_1',
    };
    const itemId = workOrder.checklistItems[0].id;

    const withEvidence = await service.uploadChecklistEvidence(
      workOrder.id,
      itemId,
      {
        originalname: 'saha-kontrolu.txt',
        mimetype: 'text/plain',
        size: 18,
        buffer: Buffer.from('kontrol tamamlandi'),
      },
      personnel,
    );

    expect(withEvidence.checklistItems[0]).toMatchObject({
      evidenceFileName: 'saha-kontrolu.txt',
      evidenceMimeType: 'text/plain',
    });
    await expect(
      service.updateChecklistItem(
        workOrder.id,
        itemId,
        { completed: true },
        personnel,
      ),
    ).resolves.toMatchObject({
      checklistItems: [
        expect.objectContaining({ completedAt: expect.any(String) }),
      ],
    });
    await expect(
      service.downloadChecklistEvidence(workOrder.id, itemId, personnel),
    ).resolves.toMatchObject({
      fileName: 'saha-kontrolu.txt',
      mimeType: 'text/plain',
      data: Buffer.from('kontrol tamamlandi'),
    });
  });

  it('does not let personnel outside the active team update the checklist', async () => {
    const workOrder = await service.create({
      ...createInput(),
      checklistItems: [{ title: 'Sahayı kontrol et' }],
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });

    await expect(
      service.updateChecklistItem(
        workOrder.id,
        workOrder.checklistItems[0].id,
        { completed: true },
        {
          id: 'user_2',
          email: 'other@example.com',
          role: 'personnel',
          personnelId: 'personnel_2',
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('freezes checklist structure after personnel have joined', async () => {
    const workOrder = await service.create({
      ...createInput(),
      checklistItems: [{ title: 'İlk kontrol' }],
    });
    await service.claim(workOrder.id, { personnelId: 'personnel_1' });

    await expect(
      service.update(
        workOrder.id,
        { checklistItems: [{ title: 'Değiştirilen kontrol' }] },
        {
          id: 'manager_1',
          email: 'manager@example.com',
          role: 'province_manager',
          region: createInput().region,
          province: createInput().province,
        },
      ),
    ).rejects.toThrow(ConflictException);
  });
});
