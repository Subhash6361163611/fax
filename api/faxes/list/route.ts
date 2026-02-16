import { NextRequest, NextResponse } from 'next/server';
import { FaxStorageService } from '@/lib/fax-storage';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '100', 10);

    const storageService = new FaxStorageService();
    const faxes = await storageService.getAllFaxes(limit);

    return NextResponse.json({
      success: true,
      count: faxes.length,
      faxes,
    });
  } catch (error: any) {
    console.error('Error fetching faxes:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to fetch faxes',
      },
      { status: 500 }
    );
  }
}

