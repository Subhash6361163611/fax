import { NextRequest, NextResponse } from 'next/server';
import RingCentralService, { RingCentralAccount } from '@/lib/ringcentral';

const DEFAULT_ACCOUNT: RingCentralAccount = 'beth_israel';

export const dynamic = 'force-dynamic';

/**
 * API route to fetch and serve files from RingCentral
 * Accepts attachment URI and optional account (lhc | beth_israel) as query parameters
 */
export async function GET(request: NextRequest) {
  try {
    const attachmentUri = request.nextUrl.searchParams.get('uri');
    const account = request.nextUrl.searchParams.get('account');
    const rcAccount: RingCentralAccount = account === 'lhc' ? 'lhc' : DEFAULT_ACCOUNT;

    if (!attachmentUri) {
      return NextResponse.json(
        { error: 'Attachment URI is required. Use ?uri=... query parameter' },
        { status: 400 }
      );
    }

    const ringCentral = new RingCentralService(rcAccount);
    
    // Authenticate with RingCentral
    await ringCentral.authenticate();

    // Add a small delay to avoid rate limiting (500ms)
    await new Promise(resolve => setTimeout(resolve, 500));

    // Download the document from RingCentral (with retry logic for 429 errors)
    const fileBuffer = await ringCentral.downloadFaxDocument(attachmentUri);
    
    // Determine content type from URI or default to PDF
    let contentType = 'application/pdf';
    if (attachmentUri.includes('.tiff') || attachmentUri.includes('.tif')) {
      contentType = 'image/tiff';
    } else if (attachmentUri.includes('.png')) {
      contentType = 'image/png';
    } else if (attachmentUri.includes('.jpg') || attachmentUri.includes('.jpeg')) {
      contentType = 'image/jpeg';
    }

    return new NextResponse(new Uint8Array(fileBuffer), {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `inline; filename="fax-document.pdf"`,
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (error: any) {
    console.error('Error fetching file:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch file' },
      { status: 500 }
    );
  }
}
