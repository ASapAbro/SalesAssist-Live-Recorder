'use client';

import { useState, useRef, useEffect } from 'react';
import { Mic, StopCircle, FileText, Search, Lightbulb, ListChecks, HelpCircle, Download } from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

// Define the structure for analysis data in both languages
interface AnalysisData {
  keywords?: string[];
  motsCles?: string[];
  clientNeeds?: string[];
  besoinsClient?: string[];
  constraints?: string[];
  contraintes?: string[];
  questionsToAsk?: string[];
  questionsAPoser?: string[];
}

const AudioRecorder = () => {
  const [isRecording, setIsRecording] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [transcription, setTranscription] = useState('');
  const [analysis, setAnalysis] = useState<AnalysisData>({});
  const [lang, setLang] = useState<'fr' | 'en'>('fr'); // Default to French

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const webSocketRef = useRef<WebSocket | null>(null);
  const transcriptionEndRef = useRef<HTMLDivElement | null>(null);
  const transcriptionPanelRef = useRef<HTMLDivElement | null>(null);
  const analysisPanelRef = useRef<HTMLDivElement | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (webSocketRef.current) webSocketRef.current.close();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  // Auto-scroll transcription panel
  useEffect(() => {
    if (transcriptionEndRef.current) {
      transcriptionEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [transcription]);

  const startRecording = async (selectedLang: 'fr' | 'en') => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      webSocketRef.current = new WebSocket('ws://localhost:3001');

      webSocketRef.current.onopen = () => {
        // Send the selected language as the first message
        webSocketRef.current?.send(selectedLang);
        
        setIsRecording(true);
        setTranscription('');
        setAnalysis({});
        setLang(selectedLang);

        mediaRecorderRef.current = new MediaRecorder(stream, { mimeType: 'audio/webm' });
        mediaRecorderRef.current.ondataavailable = (event) => {
          if (event.data.size > 0 && webSocketRef.current?.readyState === WebSocket.OPEN) {
            webSocketRef.current.send(event.data);
          }
        };
        mediaRecorderRef.current.start(2000);
      };

      webSocketRef.current.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.type === 'transcript') {
          setTranscription((prev) => prev + message.text + ' ');
          // The lang is now set at the start, but we can keep this for safety
          if (message.lang && message.lang !== lang) setLang(message.lang);
        } else if (message.type === 'analysis') {
          setAnalysis((prev) => {
            const newData = message.data;
            const updatedAnalysis: AnalysisData = { ...prev };
            
            // Merge keywords
            const newKeywords = newData.keywords || newData.motsCles || [];
            const existingKeywords = prev.keywords || prev.motsCles || [];
            if (lang === 'fr') {
              updatedAnalysis.motsCles = [...new Set([...existingKeywords, ...newKeywords])];
            } else {
              updatedAnalysis.keywords = [...new Set([...existingKeywords, ...newKeywords])];
            }

            // Merge client needs
            const newClientNeeds = newData.clientNeeds || newData.besoinsClient || [];
            const existingClientNeeds = prev.clientNeeds || prev.besoinsClient || [];
             if (lang === 'fr') {
              updatedAnalysis.besoinsClient = [...new Set([...existingClientNeeds, ...newClientNeeds])];
            } else {
              updatedAnalysis.clientNeeds = [...new Set([...existingClientNeeds, ...newClientNeeds])];
            }

            // Merge constraints
            const newConstraints = newData.constraints || newData.contraintes || [];
            const existingConstraints = prev.constraints || prev.contraintes || [];
             if (lang === 'fr') {
              updatedAnalysis.contraintes = [...new Set([...existingConstraints, ...newConstraints])];
            } else {
              updatedAnalysis.constraints = [...new Set([...existingConstraints, ...newConstraints])];
            }

            // Merge questions to ask
            const newQuestions = newData.questionsToAsk || newData.questionsAPoser || [];
            const existingQuestions = prev.questionsToAsk || prev.questionsAPoser || [];
             if (lang === 'fr') {
              updatedAnalysis.questionsAPoser = [...new Set([...existingQuestions, ...newQuestions])];
            } else {
              updatedAnalysis.questionsToAsk = [...new Set([...existingQuestions, ...newQuestions])];
            }

            return updatedAnalysis;
          });
        }
      };

      webSocketRef.current.onclose = () => setIsRecording(false);
      webSocketRef.current.onerror = () => setIsRecording(false);

    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Could not start recording. Please ensure you have given microphone permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    if (webSocketRef.current) webSocketRef.current.close();
    setIsRecording(false);
  };

  const exportToPDF = async () => {
    if (!transcription && !hasAnalysisData) {
      alert("There is no content to export.");
      return;
    }

    setIsExporting(true);

    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const margin = 15;
    const docWidth = doc.internal.pageSize.getWidth();
    const docHeight = doc.internal.pageSize.getHeight();

    doc.setFontSize(22);
    doc.text("SalesAssist - Conversation Summary", docWidth / 2, margin, { align: 'center' });
    doc.setFontSize(12);
    doc.text(new Date().toLocaleString(), docWidth / 2, margin + 7, { align: 'center' });

    let currentY = margin + 20;

    // Render transcription panel to image and add to PDF
    if (transcriptionPanelRef.current) {
      await html2canvas(transcriptionPanelRef.current, { scale: 2, useCORS: true, backgroundColor: '#ffffff' }).then(canvas => {
        const imgData = canvas.toDataURL('image/png');
        const imgWidth = docWidth - margin * 2;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        doc.setFontSize(16);
        doc.text(lang === 'fr' ? "Transcription en direct" : "Live Transcription", margin, currentY);
        currentY += 8;
        if (currentY + imgHeight > docHeight - margin) { doc.addPage(); currentY = margin; }
        doc.addImage(imgData, 'PNG', margin, currentY, imgWidth, imgHeight);
        currentY += imgHeight + 10;
      });
    }

    // Render analysis panel to image and add to PDF
    if (analysisPanelRef.current && hasAnalysisData) {
      await html2canvas(analysisPanelRef.current, { scale: 2, useCORS: true, backgroundColor: '#ffffff' }).then(canvas => {
        const imgData = canvas.toDataURL('image/png');
        const imgWidth = docWidth - margin * 2;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        if (currentY + 20 > docHeight - margin) { doc.addPage(); currentY = margin; }
        doc.setFontSize(16);
        doc.text(lang === 'fr' ? "Analyse de la conversation" : "Conversation Analysis", margin, currentY);
        currentY += 8;
        if (currentY + imgHeight > docHeight - margin) { doc.addPage(); currentY = margin; }
        doc.addImage(imgData, 'PNG', margin, currentY, imgWidth, imgHeight);
      });
    }

    doc.save(`SalesAssist-Summary-${new Date().toISOString().split('T')[0]}.pdf`);
    setIsExporting(false);
  };

  const renderAnalysisList = (title: string, items: string[], icon: React.ReactNode) => {
    if (!items || items.length === 0) return null;
    return (
      <div>
        <h4 className="font-bold text-gray-700 flex items-center mb-2">
          {icon}
          <span className="ml-2">{title}</span>
        </h4>
        <ul className="list-disc list-inside text-gray-800 pl-4 space-y-1">
          {items.map((item, i) => <li key={i}>{item}</li>)}
        </ul>
      </div>
    );
  };

  const keywords = analysis.keywords || analysis.motsCles || [];
  const clientNeeds = analysis.clientNeeds || analysis.besoinsClient || [];
  const constraints = analysis.constraints || analysis.contraintes || [];
  const questionsToAsk = analysis.questionsToAsk || analysis.questionsAPoser || [];
  const hasAnalysisData = keywords.length > 0 || clientNeeds.length > 0 || constraints.length > 0 || questionsToAsk.length > 0;

  return (
    <div className="bg-gray-50 min-h-screen p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto">
        <header className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">SalesAssist Live Recorder</h1>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <button onClick={() => setLang('fr')} className={`px-3 py-1 rounded-md text-sm ${lang === 'fr' ? 'bg-blue-600 text-white' : 'bg-gray-200'}`} disabled={isRecording}>FR</button>
              <button onClick={() => setLang('en')} className={`px-3 py-1 rounded-md text-sm ${lang === 'en' ? 'bg-blue-600 text-white' : 'bg-gray-200'}`} disabled={isRecording}>EN</button>
            </div>
            <button
              onClick={exportToPDF}
              disabled={isRecording || isExporting}
              className="flex items-center justify-center px-6 py-3 rounded-full text-white font-bold shadow-lg bg-green-600 hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              <Download className="mr-2" />
              {isExporting ? 'Exporting...' : 'Export PDF'}
            </button>
            <button
              onClick={() => isRecording ? stopRecording() : startRecording(lang)}
              disabled={isExporting}
              className={`flex items-center justify-center w-48 h-16 rounded-full text-white font-bold shadow-lg transition-all duration-300 ease-in-out ${isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'} disabled:bg-gray-400 disabled:cursor-not-allowed`}
            >
              {isRecording ? (
                <>
                  <StopCircle className="mr-2" />
                  Stop Recording
                </>
              ) : (
                <>
                  <Mic className="mr-2" />
                  Start Recording
                </>
              )}
            </button>
          </div>
        </header>

        {isRecording && (
          <div className="flex items-center justify-center space-x-2 mb-6 text-lg text-gray-600">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
            </span>
            <span>Recording in progress...</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Transcription Card */}
          <div className="bg-white p-6 rounded-xl shadow-md">
            <h3 className="font-semibold text-xl text-gray-800 flex items-center mb-4">
              <FileText className="mr-2 text-blue-500" />
              {lang === 'fr' ? "Transcription en direct" : "Live Transcription"}
            </h3>
            <div ref={transcriptionPanelRef} className="mt-2 p-4 border rounded-lg h-96 overflow-y-auto bg-gray-50 text-lg leading-relaxed">
              {transcription ? (
                <>
                  <p className="whitespace-pre-wrap text-gray-800">{transcription}</p>
                  <div ref={transcriptionEndRef} />
                </>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-400">
                  <p>{isRecording ? (lang === 'fr' ? 'Écoute...' : 'Listening...') : (lang === 'fr' ? "Démarrez l'enregistrement pour voir la transcription." : 'Start recording to see transcription.')}</p>
                </div>
              )}
            </div>
          </div>

          {/* Analysis Card */}
          <div className="bg-white p-6 rounded-xl shadow-md">
            <h3 className="font-semibold text-xl text-gray-800 flex items-center mb-4">
              <Search className="mr-2 text-blue-500" />
              {lang === 'fr' ? "Analyse de la conversation" : "Conversation Analysis"}
            </h3>
            <div ref={analysisPanelRef} className="mt-2 p-4 border rounded-lg h-96 overflow-y-auto bg-gray-50 space-y-6">
              {hasAnalysisData ? (
                <>
                  {keywords.length > 0 && (
                     <div>
                        <h4 className="font-bold text-gray-700 flex items-center mb-2">
                          <Lightbulb className="w-5 h-5 mr-2 text-yellow-500" />
                          {lang === 'fr' ? "Mots Clés" : "Keywords"}
                        </h4>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {keywords.map((kw, i) => <span key={i} className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full font-medium">{kw}</span>)}
                        </div>
                      </div>
                  )}
                  {renderAnalysisList(lang === 'fr' ? "Besoins du Client" : "Client Needs", clientNeeds, <ListChecks className="w-5 h-5 mr-2 text-green-500" />)}
                  {renderAnalysisList(lang === 'fr' ? "Contraintes" : "Constraints", constraints, <ListChecks className="w-5 h-5 mr-2 text-red-500" />)}
                  {renderAnalysisList(lang === 'fr' ? "Questions à Poser" : "Questions to Ask", questionsToAsk, <HelpCircle className="w-5 h-5 mr-2 text-purple-500" />)}
                </>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-400">
                  <p>{isRecording ? (lang === 'fr' ? 'Analyse en cours...' : 'Analyzing...') : (lang === 'fr' ? "L'analyse apparaîtra ici." : 'Analysis will appear here.')}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AudioRecorder;
