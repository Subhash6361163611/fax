import { NextRequest, NextResponse } from 'next/server';
import RingCentralService, { RingCentralAccount } from '@/lib/ringcentral';
import { FaxStorageService } from '@/lib/fax-storage';

const DEFAULT_ACCOUNT: RingCentralAccount = 'beth_israel';

export async function POST(request: NextRequest) {
  try {
    const { daysBack, startDate, endDate, phoneNumber, direction, account } = await request.json().catch(() => ({}));
    const rcAccount: RingCentralAccount = account === 'lhc' ? 'lhc' : DEFAULT_ACCOUNT;

    const ringCentral = new RingCentralService(rcAccount);
    const storageService = new FaxStorageService();

    // Authenticate with RingCentral
    await ringCentral.authenticate();

    // Fetch faxes from RingCentral
    let faxes;
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      faxes = await ringCentral.getFaxesByDateRange(start, end, {
        phoneNumber,
        direction,
      });
    } else {
      faxes = await ringCentral.getFaxes(Number(daysBack || 2), {
        phoneNumber,
        direction,
      });
    }

    const results = {
      total: faxes.length,
      new: 0,
      updated: 0,
      skipped: 0,
      errors: 0,
      details: [] as Array<{ id: string; status: string; error?: string }>,
    };

    // Process each fax
    for (const fax of faxes) {
      try {
        const faxId = String(fax.id || fax.messageId);
        
        // Check if fax already exists
        const exists = await storageService.faxExists(faxId);
        
        // Download document if available
        let documentBuffer: Buffer | undefined;
        let documentContentType: string | undefined;

        if (fax.attachments && fax.attachments.length > 0) {
          const attachment = fax.attachments[0] as { uri?: string; errorCode?: string; contentType?: string };
          if (!attachment.errorCode && attachment.uri) {
            try {
              // Add delay to avoid rate limiting
              await new Promise(resolve => setTimeout(resolve, 500));
              documentBuffer = await ringCentral.downloadFaxDocument(attachment.uri);
              documentContentType = attachment.contentType || 'application/pdf';
            } catch (error: any) {
              console.error(`Failed to download document for fax ${faxId}:`, error);
              // Continue without document - metadata will still be stored
            }
          }
        }

        // Store fax in Firebase
        await storageService.storeFax(fax, documentBuffer, documentContentType);
        
        if (exists) {
          results.updated++;
          results.details.push({
            id: faxId,
            status: 'updated',
          });
        } else {
          results.new++;
          results.details.push({
            id: faxId,
            status: 'created',
          });
        }
      } catch (error: any) {
        results.errors++;
        const faxId = String(fax.id || fax.messageId || 'unknown');
        results.details.push({
          id: faxId,
          status: 'error',
          error: error.message || 'Unknown error',
        });
        console.error(`Error processing fax ${faxId}:`, error);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${results.total} faxes: ${results.new} new, ${results.updated} updated, ${results.errors} errors`,
      results,
    });
  } catch (error: any) {
    console.error('Error fetching and updating faxes:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to fetch and update faxes',
      },
      { status: 500 }
    );
  }
}

