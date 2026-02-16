import { NextRequest, NextResponse } from 'next/server';
import RingCentralService, { RingCentralAccount } from '@/lib/ringcentral';

const DEFAULT_ACCOUNT: RingCentralAccount = 'beth_israel';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const account = request.nextUrl.searchParams.get('account');
    const rcAccount: RingCentralAccount = account === 'lhc' ? 'lhc' : DEFAULT_ACCOUNT;

    const ringCentral = new RingCentralService(rcAccount);
    
    // Authenticate with RingCentral
    await ringCentral.authenticate();

    // Get the URI from query params or construct it from ID
    const uri = request.nextUrl.searchParams.get('uri');
    
    if (!uri) {
      return NextResponse.json(
        {
          success: false,
          error: 'Fax URI is required. Please provide ?uri=... query parameter',
        },
        { status: 400 }
      );
    }

    // Fetch fax from RingCentral using the URI
    const fax = await ringCentral.getFaxById(uri);

    return NextResponse.json({
      success: true,
      fax, // Return raw API response
    });
  } catch (error: any) {
    console.error('Error fetching fax:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to fetch fax',
      },
      { status: 500 }
    );
  }
}

