import { NextRequest, NextResponse } from 'next/server';
import { collection, getDocs, query, where, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { OCRService } from '@/lib/ocr-service';
import { AzureOpenAIService } from '@/lib/azure-openai';

interface ExtractedFaxData {
  id: string;
  creationTime: string;
  subject?: string;
  from?: {
    phoneNumber?: string;
    name?: string;
  };
  extractionStatus: 'success' | 'ocr_failed' | 'llm_failed' | 'no_document';
  rawTextPreview?: string;
  extracted?: any;
  error?: string;
}

export async function POST(request: NextRequest) {
  const ocrService = new OCRService();
  
  try {
    // Get limit from request (default 5)
    const { limit: requestLimit = 5 } = await request.json().catch(() => ({ limit: 5 }));
    const maxLimit = Math.min(Number(requestLimit) || 5, 10); // Cap at 10 for safety

    // Query Firebase for faxes where isUploadedWAV = false and documentUrl exists
    const faxesRef = collection(db, 'faxes');
    const q = query(
      faxesRef,
      where('isUploadedWAV', '==', false),
      limit(maxLimit)
    );

    const querySnapshot = await getDocs(q);
    const faxes = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    })) as Array<{ id: string; documentUrl?: string; creationTime?: string; subject?: string; from?: any }>;

    console.log(`Found ${faxes.length} faxes to process`);

    const results: ExtractedFaxData[] = [];

    // Process each fax
    for (const fax of faxes) {
      const faxId = fax.id;
      const documentUrl = fax.documentUrl;

      // Skip if no document
      if (!documentUrl || typeof documentUrl !== 'string') {
        results.push({
          id: faxId,
          creationTime: fax.creationTime || '',
          subject: fax.subject,
          from: fax.from,
          extractionStatus: 'no_document',
          error: 'No document URL found',
        });
        continue;
      }

      try {
        // Step 1: Extract text using OCR
        console.log(`Processing OCR for fax ${faxId}...`);
        let ocrText: string;
        
        try {
          ocrText = await ocrService.extractTextFromPDF(documentUrl);
          console.log(`OCR extracted ${ocrText.length} characters for fax ${faxId}`);
        } catch (ocrError: any) {
          console.error(`OCR failed for fax ${faxId}:`, ocrError);
          results.push({
            id: faxId,
            creationTime: fax.creationTime || '',
            subject: fax.subject,
            from: fax.from,
            extractionStatus: 'ocr_failed',
            rawTextPreview: '',
            error: `OCR failed: ${ocrError.message}`,
          });
          continue;
        }

        // Step 2: Extract structured data using Azure OpenAI
        console.log(`Extracting medical data for fax ${faxId}...`);
        let extracted: any;
        
        try {
          const openAIService = new AzureOpenAIService();
          extracted = await openAIService.extractMedicalData(ocrText, {
            subject: fax.subject,
            creationTime: fax.creationTime,
          });
          console.log(`Successfully extracted data for fax ${faxId}`);
        } catch (llmError: any) {
          console.error(`LLM extraction failed for fax ${faxId}:`, llmError);
          results.push({
            id: faxId,
            creationTime: fax.creationTime || '',
            subject: fax.subject,
            from: fax.from,
            extractionStatus: 'llm_failed',
            rawTextPreview: ocrText.substring(0, 500), // First 500 chars as preview
            error: `LLM extraction failed: ${llmError.message}`,
          });
          continue;
        }

        // Success!
        results.push({
          id: faxId,
          creationTime: fax.creationTime || '',
          subject: fax.subject,
          from: fax.from,
          extractionStatus: 'success',
          rawTextPreview: ocrText.substring(0, 500), // First 500 chars as preview
          extracted,
        });

      } catch (error: any) {
        console.error(`Unexpected error processing fax ${faxId}:`, error);
        results.push({
          id: faxId,
          creationTime: fax.creationTime || '',
          subject: fax.subject,
          from: fax.from,
          extractionStatus: 'ocr_failed',
          error: `Unexpected error: ${error.message}`,
        });
      }
    }

    // Cleanup OCR worker
    await ocrService.terminate();

    return NextResponse.json({
      success: true,
      message: `Processed ${results.length} faxes`,
      results,
      summary: {
        total: results.length,
        success: results.filter(r => r.extractionStatus === 'success').length,
        ocrFailed: results.filter(r => r.extractionStatus === 'ocr_failed').length,
        llmFailed: results.filter(r => r.extractionStatus === 'llm_failed').length,
        noDocument: results.filter(r => r.extractionStatus === 'no_document').length,
      },
    });
  } catch (error: any) {
    console.error('Error in medical extraction:', error);
    await ocrService.terminate();
    
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to extract medical data',
      },
      { status: 500 }
    );
  }
}

