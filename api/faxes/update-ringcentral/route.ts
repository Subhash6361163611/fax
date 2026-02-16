import { NextRequest, NextResponse } from 'next/server';
import RingCentralService, { RingCentralAccount } from '@/lib/ringcentral';
import { FaxStorageService } from '@/lib/fax-storage';

const DEFAULT_ACCOUNT: RingCentralAccount = 'beth_israel';

export async function POST(request: NextRequest) {
  try {
    const { account } = await request.json().catch(() => ({}));
    const rcAccount: RingCentralAccount = account === 'lhc' ? 'lhc' : DEFAULT_ACCOUNT;

    const ringCentral = new RingCentralService(rcAccount);
    const storageService = new FaxStorageService();

    // Authenticate with RingCentral
    await ringCentral.authenticate();

    // Get all faxes where isUploadedDA is true and readStatus is Unread
    const faxesToUpdate = await storageService.getFaxesByUploadStatus(true, 'Unread');

    if (faxesToUpdate.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No faxes found to update',
        total: 0,
        updated: 0,
        failed: 0,
        details: [],
      });
    }

    const results = {
      total: faxesToUpdate.length,
      updated: 0,
      failed: 0,
      details: [] as Array<{ id: string; status: string; error?: string }>,
    };

    // Process each fax
    for (const fax of faxesToUpdate) {
      try {
        // Check if fax has a URI (required for RingCentral API call)
        if (!fax.uri) {
          results.failed++;
          results.details.push({
            id: fax.id,
            status: 'error',
            error: 'Missing URI - cannot update RingCentral',
          });
          continue;
        }

        // Update read status in RingCentral
        await ringCentral.updateReadStatus(fax.uri, 'Read');

        // If successful, update Firebase
        await storageService.updateReadStatus(fax.id, 'Read');

        results.updated++;
        results.details.push({
          id: fax.id,
          status: 'success',
        });
      } catch (error: any) {
        results.failed++;
        results.details.push({
          id: fax.id,
          status: 'error',
          error: error.message || 'Unknown error',
        });
        console.error(`Error updating fax ${fax.id}:`, error);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Updated ${results.updated} out of ${results.total} faxes`,
      total: results.total,
      updated: results.updated,
      failed: results.failed,
      details: results.details,
    });
  } catch (error: any) {
    console.error('Error updating RingCentral read status:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to update RingCentral read status',
      },
      { status: 500 }
    );
  }
}
