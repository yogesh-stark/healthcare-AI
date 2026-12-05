import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  ConversationTurn,
  DiagnosisResult,
  FixActionType,
  FixOption,
  IncidentRecord,
  LanguageCode,
  LogEntry,
  ScenarioId,
  ServiceId,
  SimulatedService,
  TrendDayBucket,
  UrgencyLevel,
} from '../src/types/sentinel.ts';

const LANGUAGE_NAMES: Record<LanguageCode, string> = {
  en: 'English',
  ta: 'Tamil (தமிழ்)',
  hi: 'Hindi (हिन्दी)',
  te: 'Telugu (తెలుగు)',
  ml: 'Malayalam (മലയാളം)',
  kn: 'Kannada (ಕನ್ನಡ)',
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildFixOptionsCatalog(scenarioId: ScenarioId, language: LanguageCode): FixOption[] {
  const t = getLocalizedFixTexts(language);

  const failover: FixOption = {
    id: 'fix-failover',
    actionType: 'failover_replica',
    title: t.failover.title,
    description: t.failover.description,
    benefit: t.failover.benefit,
    risk: t.failover.risk,
    benefitScore: scenarioId === 'db-delay' ? 96 : 42,
    riskScore: 34,
    estimatedRecoverySec: 18,
    extraCostPerHourUsd: 1.45,
    recommended: scenarioId === 'db-delay',
    risky: true,
    predictedOutcome: t.failover.predictedOutcome,
    changeSummary: t.failover.changeSummary,
  };

  const scaleUp: FixOption = {
    id: 'fix-scale',
    actionType: 'scale_up',
    title: t.scale.title,
    description: t.scale.description,
    benefit: t.scale.benefit,
    risk: t.scale.risk,
    benefitScore: scenarioId === 'high-cpu' ? 95 : scenarioId === 'db-delay' ? 48 : 35,
    riskScore: 22,
    estimatedRecoverySec: 25,
    extraCostPerHourUsd: 2.1,
    recommended: scenarioId === 'high-cpu',
    risky: true,
    predictedOutcome: t.scale.predictedOutcome,
    changeSummary: t.scale.changeSummary,
  };

  const restart: FixOption = {
    id: 'fix-restart',
    actionType: 'restart',
    title: t.restart.title,
    description: t.restart.description,
    benefit: t.restart.benefit,
    risk: t.restart.risk,
    benefitScore: scenarioId === 'memory-leak' ? 94 : scenarioId === 'network-failure' ? 92 : 55,
    riskScore: 40,
    estimatedRecoverySec: 15,
    extraCostPerHourUsd: 0.0,
    recommended: scenarioId === 'memory-leak' || scenarioId === 'network-failure',
    risky: true,
    predictedOutcome: t.restart.predictedOutcome,
    changeSummary: t.restart.changeSummary,
  };

  const clearCache: FixOption = {
    id: 'fix-cache',
    actionType: 'clear_cache',
    title: t.cache.title,
    description: t.cache.description,
    benefit: t.cache.benefit,
    risk: t.cache.risk,
    benefitScore: scenarioId === 'db-delay' ? 32 : 28,
    riskScore: 15,
    estimatedRecoverySec: 8,
    extraCostPerHourUsd: 0.0,
    recommended: false,
    risky: false,
    predictedOutcome: t.cache.predictedOutcome,
    changeSummary: t.cache.changeSummary,
  };

  const rollback: FixOption = {
    id: 'fix-rollback',
    actionType: 'rollback',
    title: t.rollback.title,
    description: t.rollback.description,
    benefit: t.rollback.benefit,
    risk: t.rollback.risk,
    benefitScore: scenarioId === 'high-cpu' ? 68 : 40,
    riskScore: 30,
    estimatedRecoverySec: 35,
    extraCostPerHourUsd: 0.0,
    recommended: false,
    risky: false,
    predictedOutcome: t.rollback.predictedOutcome,
    changeSummary: t.rollback.changeSummary,
  };

  if (scenarioId === 'db-delay') {
    return [failover, clearCache, scaleUp];
  }
  if (scenarioId === 'high-cpu') {
    return [scaleUp, rollback, clearCache];
  }
  if (scenarioId === 'memory-leak') {
    return [restart, scaleUp, rollback];
  }
  if (scenarioId === 'network-failure') {
    return [restart, failover, clearCache];
  }
  return [clearCache, restart, rollback];
}

function getLocalizedFixTexts(language: LanguageCode) {
  const dict: Record<
    LanguageCode,
    Record<
      'failover' | 'scale' | 'restart' | 'cache' | 'rollback',
      {
        title: string;
        description: string;
        benefit: string;
        risk: string;
        predictedOutcome: string;
        changeSummary: string;
      }
    >
  > = {
    en: {
      failover: {
        title: 'Failover to Standby Replica',
        description: 'Promote the synchronized standby database node and drain slow primary locks.',
        benefit: 'Cuts query response time below 35ms immediately without dropping active queues.',
        risk: 'Brief 3-second read-only pause while connection pools rebind to the replica.',
        predictedOutcome:
          'Predicted: Database Service drops from ~1900ms to ~28ms within 18s; Appointment API and Web App recover automatically.',
        changeSummary: 'Promotes standby DB replica to primary and updates Appointment API pool target.',
      },
      scale: {
        title: 'Scale Up Compute (+2 Replicas)',
        description: 'Add two horizontal worker instances behind the service load balancer.',
        benefit: 'Absorbs burst traffic and drops CPU utilization below 45%.',
        risk: 'Adds cloud compute cost ($2.10/hr) until scaled back down.',
        predictedOutcome:
          'Predicted: API CPU drops from >94% to ~42% in 25s; queueing latency clears across outpatient terminals.',
        changeSummary: 'Increases replica count by +2 on the overloaded compute tier.',
      },
      restart: {
        title: 'Rolling Service Restart',
        description: 'Gracefully drain active jobs and restart worker containers with fresh memory.',
        benefit: 'Clears memory leaks and resets stalled network gateway sockets at $0 extra cost.',
        risk: 'In-flight reminder batches pause for ~10s during container cycle.',
        predictedOutcome:
          'Predicted: Memory usage resets from >94% to ~32% (or gateway packet loss clears to 0%); downstream alerts clear.',
        changeSummary: 'Performs a rolling zero-downtime restart of the target service pods.',
      },
      cache: {
        title: 'Clear Application Query Cache',
        description: 'Flush stale lookup keys from the in-memory session and schedule cache.',
        benefit: 'Low-risk cache refresh with zero infrastructure changes.',
        risk: 'Temporary cache miss spike; does NOT fix underlying DB I/O or network packet loss.',
        predictedOutcome:
          'Predicted: Minimal effect on primary DB disk latency or network drops; may require a follow-up infrastructure fix.',
        changeSummary: 'Flushes non-persistent schedule lookup keys in simulated Redis memory.',
      },
      rollback: {
        title: 'Rollback Last Config Change',
        description: 'Revert the latest deployment manifest to the prior verified stable release.',
        benefit: 'Removes recent config regressions cleanly.',
        risk: 'Reverts harmless UI/scheduler tweaks deployed in the latest build.',
        predictedOutcome:
          'Predicted: Moderately reduces request overhead if caused by a recent release, otherwise latency persists.',
        changeSummary: 'Restores previous deployment revision v2.14.0 on simulated cluster.',
      },
    },
    ta: {
      failover: {
        title: 'துணை தரவுத்தளத்திற்கு மாற்றவும் (Failover)',
        description: 'தயார் நிலையில் உள்ள தரவுத்தள நகலை முதன்மை சேவையகமாக மாற்றவும்.',
        benefit: 'பதில் நேரத்தை உடனடியாக 35ms-க்குக் கீழே குறைக்கும்.',
        risk: 'இணைப்புகள் மாறும்போது 3 வினாடிகள் சிறிய தாமதம் ஏற்படலாம்.',
        predictedOutcome: 'கணிப்பு: 18 வினாடிகளில் தரவுத்தள வேகம் 28ms ஆக சீராகும்; Appointment API & Web App மீளும்.',
        changeSummary: 'துணை தரவுத்தளத்தை முதன்மை நிலையாக மாற்றி API இணைப்புகளைப் புதுப்பிக்கும்.',
      },
      scale: {
        title: 'கூடுதல் சேவையகங்களைச் சேர்க்கவும் (+2 Replicas)',
        description: 'அதிகப் படியான கோரிக்கைகளைப் பகிர 2 புதிய சேவையகங்களை இயக்கவும்.',
        benefit: 'CPU பயன்பாட்டை 45%-க்குக் கீழே குறைத்து வேகத்தை மீட்கும்.',
        risk: 'மணிக்கு $2.10 கூடுதல் கிளவுட் செலவு ஏற்படும்.',
        predictedOutcome: 'கணிப்பு: 25 வினாடிகளில் API CPU 95%-லிருந்து 42% ஆகக் குறையும்.',
        changeSummary: 'சேவைப் பிரிவில் கூடுதலாக 2 நகல் சேவையகங்களைச் சேர்க்கும்.',
      },
      restart: {
        title: 'சேவையை மறுதொடக்கம் செய்க (Rolling Restart)',
        description: 'நினைவகக் கசிவு மற்றும் முடங்கிய இணைப்புகளைச் சரிசெய்ய சேவையைப் புதுப்பிக்கவும்.',
        benefit: 'கூடுதல் செலவின்றி நினைவகம் மற்றும் பிணைய இணைப்புகளைச் சீராக்கும்.',
        risk: 'மறுதொடக்கத்தின் போது சுமார் 10 வினாடிகள் செய்திகள் தாமதமாகலாம்.',
        predictedOutcome: 'கணிப்பு: நினைவகப் பயன்பாடு 32% ஆகக் குறையும் அல்லது பிணையப் பிழை 0% ஆகும்.',
        changeSummary: 'பாதிக்கப்பட்ட சேவைப் பெட்டிகளை வரிசையாக மறுதொடக்கம் செய்யும்.',
      },
      cache: {
        title: 'தற்காலிக நினைவகத்தை அழிக்கவும் (Clear Cache)',
        description: 'பழைய அட்டவணைத் தேடல் தற்காலிகத் தரவுகளை அழிக்கவும்.',
        benefit: 'குறைந்த ஆபத்துள்ள விரைவான சுத்திகரிப்பு.',
        risk: 'அடிப்படை தரவுத்தள அல்லது பிணையப் பிரச்சினையை இது முழுமையாகத் தீர்க்காது.',
        predictedOutcome: 'கணிப்பு: முதன்மை தரவுத்தளத் தாமதத்தில் பெரிய மாற்றம் இருக்காது.',
        changeSummary: 'தற்காலிக நினைவகத்தில் உள்ள பழைய பதிவுகளை மட்டும் நீக்கும்.',
      },
      rollback: {
        title: 'முந்தைய பதிப்பிற்குத் திரும்புக (Rollback)',
        description: 'சமீபத்திய அமைப்பு மாற்றத்தை முந்தைய நிலையான பதிப்பிற்கு மாற்றவும்.',
        benefit: 'புதிய பதிப்புப் பிழைகளைத் தவிர்க்க உதவும்.',
        risk: 'சமீபத்திய சிறிய மேம்பாடுகள் தற்காலிகமாக நீக்கப்படும்.',
        predictedOutcome: 'கணிப்பு: சமீபத்திய மாற்றத்தால் வந்த பிரச்சினை எனில் வேகம் சீராகும்.',
        changeSummary: 'முந்தைய நிலையான பதிப்பை மீண்டும் நிறுவும்.',
      },
    },
    hi: {
      failover: {
        title: 'स्टैंडबाय रेप्लिका पर फ़ेलओवर करें',
        description: 'सिंक्रोनाइज़्ड बैकअप डेटाबेस नोड को प्राइमरी बनाएं और धीमे लॉक हटाएं।',
        benefit: 'रिस्पॉन्स समय तुरंत 35ms से कम हो जाता है।',
        risk: 'कनेक्शन पूल स्विच होते समय 3 सेकंड का हल्का पॉज़ हो सकता है।',
        predictedOutcome: 'अनुमान: 18 सेकंड में डेटाबेस लेटेंसी ~1900ms से घटकर ~28ms हो जाएगी।',
        changeSummary: 'स्टैंडबाय DB रेप्लिका को प्राइमरी में बदलता है।',
      },
      scale: {
        title: 'कंप्यूट स्केल अप करें (+2 Replicas)',
        description: 'लोड बैलेंसर के पीछे 2 अतिरिक्त सर्वर इंस्टेंस जोड़ें।',
        benefit: 'बर्स्ट ट्रैफिक संभालता है और CPU को 45% से नीचे लाता है।',
        risk: 'स्केल डाउन करने तक $2.10/घंटा अतिरिक्त क्लाउड लागत।',
        predictedOutcome: 'अनुमान: 25 सेकंड में API CPU >94% से घटकर ~42% हो जाएगा।',
        changeSummary: 'ओवरलोडेड सेवा पर +2 रेप्लिका जोड़ता है।',
      },
      restart: {
        title: 'रोलिंग सर्विस रीस्टार्ट',
        description: 'सक्रिय कार्यों को सुरक्षित रोककर ताज़ा मेमोरी के साथ सेवा रीस्टार्ट करें।',
        benefit: 'मेमोरी लीक और अटके हुए नेटवर्क सॉकेट को $0 अतिरिक्त लागत में ठीक करता है।',
        risk: 'रीस्टार्ट के दौरान रिमाइंडर कतार ~10 सेकंड के लिए रुक सकती है।',
        predictedOutcome: 'अनुमान: मेमोरी उपयोग >94% से ~32% पर आ जाएगा या नेटवर्क त्रुटि 0% होगी।',
        changeSummary: 'लक्षित सेवा पॉड्स का रोलिंग रीस्टार्ट करता है।',
      },
      cache: {
        title: 'एप्लिकेशन कैश साफ़ करें',
        description: 'इन-मेमोरी शेड्यूल कैश से पुरानी कुंजियां हटाएं।',
        benefit: 'बिना इंफ्रास्ट्रक्चर बदलाव के कम जोखिम वाला रिफ्रेश।',
        risk: 'यह मुख्य डेटाबेस धीमेपन या नेटवर्क पैकेट लॉस को ठीक नहीं करता।',
        predictedOutcome: 'अनुमान: मुख्य DB लेटेंसी पर न्यूनतम प्रभाव; अगला कदम आवश्यक हो सकता है।',
        changeSummary: 'सिम्युलेटेड कैश की अस्थायी प्रविष्टियां साफ़ करता है।',
      },
      rollback: {
        title: 'पिछले कॉन्फ़िग पर रोलबैक करें',
        description: 'नवीनतम डिप्लॉयमेंट को पिछले स्थिर संस्करण पर वापस ले जाएं।',
        benefit: 'हालिया कॉन्फ़िगरेशन त्रुटियों को साफ़ करता है।',
        risk: 'नवीनतम बिल्ड के छोटे अपडेट भी वापस हो जाएंगे।',
        predictedOutcome: 'अनुमान: यदि समस्या हाल के रिलीज़ से है तो लोड घटेगा।',
        changeSummary: 'सिम्युलेटेड क्लस्टर पर पिछला स्थिर संस्करण पुनर्स्थापित करता है।',
      },
    },
    te: {
      failover: {
        title: 'స్టాండ్‌బై రెప్లికాకు ఫెయిల్‌ఓవర్ చేయండి',
        description: 'సింక్ అయిన బ్యాకప్ డేటాబేస్ నోడ్‌ను ప్రైమరీగా మార్చండి.',
        benefit: 'క్వెరీ వేగాన్ని వెంటనే 35ms లోపుకు తీసుకువస్తుంది.',
        risk: 'కనెక్షన్లు మారే సమయంలో 3 సెకన్ల స్వల్ప విరామం ఉండవచ్చు.',
        predictedOutcome: 'అంచనా: 18 సెకన్లలో DB లేటెన్సీ ~28msకి తగ్గుతుంది.',
        changeSummary: 'స్టాండ్‌బై DB రెప్లికాను ప్రైమరీగా ప్రమోట్ చేస్తుంది.',
      },
      scale: {
        title: 'కంప్యూట్ స్కేల్ అప్ (+2 Replicas)',
        description: 'లోడ్ బ్యాలెన్సర్ వెనుక మరో 2 సర్వర్లను జోడించండి.',
        benefit: 'CPU వినియోగాన్ని 45% కంటే తక్కువకు తగ్గిస్తుంది.',
        risk: 'గంటకు $2.10 అదనపు క్లౌడ్ ఖర్చు ఉంటుంది.',
        predictedOutcome: 'అంచనా: 25 సెకన్లలో API CPU ~42%కి తగ్గుతుంది.',
        changeSummary: 'సేవపై +2 అదనపు రెప్లికాలను జోడిస్తుంది.',
      },
      restart: {
        title: 'రోలింగ్ సర్వీస్ రీస్టార్ట్',
        description: 'కొత్త మెమరీతో సర్వీస్ కంటైనర్లను సురక్షితంగా రీస్టార్ట్ చేయండి.',
        benefit: 'అదనపు ఖర్చు లేకుండా మెమరీ లీక్ మరియు నెట్‌వర్క్ లోపాలను తొలగిస్తుంది.',
        risk: 'రీస్టార్ట్ సమయంలో సుమారు 10 సెకన్లు రిమైండర్లు ఆగవచ్చు.',
        predictedOutcome: 'అంచనా: మెమరీ వాడకం ~32%కి తగ్గుతుంది.',
        changeSummary: 'లక్ష్య సేవ పాడ్‌లను రోలింగ్ రీస్టార్ట్ చేస్తుంది.',
      },
      cache: {
        title: 'అప్లికేషన్ క్యాష్ క్లియర్ చేయండి',
        description: 'పాత షెడ్యూల్ లుక్అప్ క్యాష్‌ను తొలగించండి.',
        benefit: 'తక్కువ రిస్క్‌తో వేగవంతమైన రిఫ్రెష్.',
        risk: 'ఇది ప్రధాన DB లేదా నెట్‌వర్క్ సమస్యను పరిష్కరించదు.',
        predictedOutcome: 'అంచనా: ప్రధాన DB లేటెన్సీపై తక్కువ ప్రభావం.',
        changeSummary: 'సిమ్యులేటెడ్ క్యాష్ ఎంట్రీలను క్లియర్ చేస్తుంది.',
      },
      rollback: {
        title: 'మునుపటి వెర్షన్‌కు రోల్‌బ్యాక్ చేయండి',
        description: 'చివరి మార్పును మునుపటి స్థిరమైన వెర్షన్‌కు మార్చండి.',
        benefit: 'ఇటీవలి కాన్ఫిగ్ లోపాలను తొలగిస్తుంది.',
        risk: 'చిన్న అప్‌డేట్లు వెనక్కి వెళ్తాయి.',
        predictedOutcome: 'అంచనా: ఇటీవలి విడుదల వల్ల సమస్య వస్తే తగ్గుతుంది.',
        changeSummary: 'మునుపటి స్థిరమైన డిప్లాయ్‌మెంట్‌ను పునరుద్ధరిస్తుంది.',
      },
    },
    ml: {
      failover: {
        title: 'സ്റ്റാൻഡ്‌ബൈ റെപ്ലിക്കയിലേക്ക് ഫെയിൽഓവർ ചെയ്യുക',
        description: 'ബാക്കപ്പ് ഡാറ്റാബേസ് നോഡ് പ്രൈമറി ആക്കി മാറ്റുക.',
        benefit: 'പ്രതികരണ സമയം ഉടൻ 35ms-ന് താഴെയാക്കുന്നു.',
        risk: 'കണക്ഷനുകൾ മാറുമ്പോൾ 3 സെക്കൻഡ് ചെറിയ താമസം വരാം.',
        predictedOutcome: 'പ്രവചനം: 18 സെക്കൻഡിനുള്ളിൽ ഡാറ്റാബേസ് വേഗത ~28ms ആകും.',
        changeSummary: 'സ്റ്റാൻഡ്‌ബൈ DB റെപ്ലിക്കയെ പ്രൈമറിയായി മാറ്റുന്നു.',
      },
      scale: {
        title: 'കമ്പ്യൂട്ട് സ്കെയിൽ അപ്പ് (+2 Replicas)',
        description: 'ലോഡ് ബാലൻസറിന് കീഴിൽ 2 അധിക സെർവറുകൾ ചേർക്കുക.',
        benefit: 'CPU ഉപയോഗം 45%-ന് താഴെ എത്തിക്കുന്നു.',
        risk: 'മണിക്കൂറിന് $2.10 അധിക ക്ലൗഡ് ചെലവ്.',
        predictedOutcome: 'പ്രവചനം: 25 സെക്കൻഡിനുള്ളിൽ API CPU ~42% ആയി കുറയും.',
        changeSummary: 'സേവനത്തിൽ +2 അധിക റെപ്ലിക്കകൾ ചേർക്കുന്നു.',
      },
      restart: {
        title: 'റോളിംഗ് സർവീസ് റീസ്റ്റാർട്ട്',
        description: 'പുതിയ മെമ്മറിയോടെ സർവീസ് കണ്ടെയ്നറുകൾ റീസ്റ്റാർട്ട് ചെയ്യുക.',
        benefit: 'അധിക ചെലവില്ലാതെ മെമ്മറി ചോർച്ചയും നെറ്റ്‌വർക്ക് തടസ്സവും നീക്കുന്നു.',
        risk: 'റീസ്റ്റാർട്ട് സമയത്ത് 10 സെക്കൻഡ് സന്ദേശങ്ങൾ വൈകിയേക്കാം.',
        predictedOutcome: 'പ്രവചനം: മെമ്മറി ഉപയോഗം ~32% ആയി കുറയും.',
        changeSummary: 'ലക്ഷ്യമിട്ട സർവീസ് പോഡുകൾ റീസ്റ്റാർട്ട് ചെയ്യുന്നു.',
      },
      cache: {
        title: 'ആപ്ലിക്കേഷൻ ക്യാഷ് മായ്ക്കുക',
        description: 'പഴയ ഷെഡ്യൂൾ ക്യാഷ് കീകൾ നീക്കം ചെയ്യുക.',
        benefit: 'കുറഞ്ഞ റിസ്കുള്ള വേഗത്തിലുള്ള റിഫ്രഷ്.',
        risk: 'പ്രധാന DB അല്ലെങ്കിൽ നെറ്റ്‌വർക്ക് പ്രശ്നം ഇത് പരിഹരിക്കില്ല.',
        predictedOutcome: 'പ്രവചനം: DB താമസത്തിൽ വലിയ മാറ്റം ഉണ്ടാകില്ല.',
        changeSummary: 'സിമുലേറ്റഡ് ക്യാഷ് എൻട്രികൾ മായ്ക്കുന്നു.',
      },
      rollback: {
        title: 'മുൻപത്തെ പതിപ്പിലേക്ക് റോൾബാക്ക് ചെയ്യുക',
        description: 'അവസാന മാറ്റം മുൻപത്തെ സ്ഥിരമായ പതിപ്പിലേക്ക് മാറ്റുക.',
        benefit: 'പുതിയ കോൺഫിഗറേഷൻ പിഴവുകൾ നീക്കുന്നു.',
        risk: 'ചെറിയ പുതിയ മാറ്റങ്ങൾ നഷ്ടമാകാം.',
        predictedOutcome: 'പ്രവചനം: പുതിയ റിലീസ് മൂലമാണെങ്കിൽ വേഗത മെച്ചപ്പെടും.',
        changeSummary: 'മുൻപത്തെ സ്ഥിരമായ റിലീസ് പുനഃസ്ഥാപിക്കുന്നു.',
      },
    },
    kn: {
      failover: {
        title: 'ಸ್ಟ್ಯಾಂಡ್‌ಬೈ ರೆಪ್ಲಿಕಾಗೆ ಫೇಲ್‌ಓವರ್ ಮಾಡಿ',
        description: 'ಬ್ಯಾಕಪ್ ಡೇಟಾಬೇಸ್ ನೋಡ್ ಅನ್ನು ಪ್ರೈಮರಿ ಆಗಿ ಬದಲಾಯಿಸಿ.',
        benefit: 'ಪ್ರತಿಕ್ರಿಯೆ ಸಮಯವನ್ನು ತಕ್ಷಣ 35ms ಗಿಂತ ಕಡಿಮೆ ಮಾಡುತ್ತದೆ.',
        risk: 'ಸಂಪರ್ಕಗಳು ಬದಲಾಗುವಾಗ 3 ಸೆಕೆಂಡ್ ಸಣ್ಣ ವಿರಾಮ ಇರಬಹುದು.',
        predictedOutcome: 'ಅಂದಾಜು: 18 ಸೆಕೆಂಡುಗಳಲ್ಲಿ DB ವೇಗ ~28ms ಗೆ ಇಳಿಯುತ್ತದೆ.',
        changeSummary: 'ಸ್ಟ್ಯಾಂಡ್‌ಬೈ DB ರೆಪ್ಲಿಕಾವನ್ನು ಪ್ರೈಮರಿಯಾಗಿ ಮಾಡುತ್ತದೆ.',
      },
      scale: {
        title: 'ಕಂಪ್ಯೂಟ್ ಸ್ಕೇಲ್ ಅಪ್ (+2 Replicas)',
        description: 'ಲೋಡ್ ಬ್ಯಾಲೆನ್ಸರ್ ಅಡಿಯಲ್ಲಿ 2 ಹೆಚ್ಚುವರಿ ಸರ್ವರ್‌ಗಳನ್ನು ಸೇರಿಸಿ.',
        benefit: 'CPU ಬಳಕೆಯನ್ನು 45% ಕ್ಕಿಂತ ಕಡಿಮೆ ಮಾಡುತ್ತದೆ.',
        risk: 'ಗಂಟೆಗೆ $2.10 ಹೆಚ್ಚುವರಿ ಕ್ಲೌಡ್ ವೆಚ್ಚ.',
        predictedOutcome: 'ಅಂದಾಜು: 25 ಸೆಕೆಂಡುಗಳಲ್ಲಿ API CPU ~42% ಗೆ ಇಳಿಯುತ್ತದೆ.',
        changeSummary: 'ಸೇವೆಯಲ್ಲಿ +2 ಹೆಚ್ಚುವರಿ ರೆಪ್ಲಿಕಾಗಳನ್ನು ಸೇರಿಸುತ್ತದೆ.',
      },
      restart: {
        title: 'ರೋಲಿಂಗ್ ಸರ್ವೀಸ್ ರಿಸ್ಟಾರ್ಟ್',
        description: 'ಹೊಸ ಮೆಮೊರಿಯೊಂದಿಗೆ ಸರ್ವೀಸ್ ಕಂಟೇನರ್‌ಗಳನ್ನು ರಿಸ್ಟಾರ್ಟ್ ಮಾಡಿ.',
        benefit: 'ಹೆಚ್ಚುವರಿ ವೆಚ್ಚವಿಲ್ಲದೆ ಮೆಮೊರಿ ಸೋರಿಕೆ ಮತ್ತು ನೆಟ್‌ವರ್ಕ್ ದೋಷ ಸರಿಪಡಿಸುತ್ತದೆ.',
        risk: 'ರಿಸ್ಟಾರ್ಟ್ ಸಮಯದಲ್ಲಿ ~10 ಸೆಕೆಂಡ್ ಸಂದೇಶಗಳು ವಿಳಂಬವಾಗಬಹುದು.',
        predictedOutcome: 'ಅಂದಾಜು: ಮೆಮೊರಿ ಬಳಕೆ ~32% ಗೆ ಇಳಿಯುತ್ತದೆ.',
        changeSummary: 'ಸೇವೆಯ ಪಾಡ್‌ಗಳನ್ನು ರೋಲಿಂಗ್ ರಿಸ್ಟಾರ್ಟ್ ಮಾಡುತ್ತದೆ.',
      },
      cache: {
        title: 'ಅಪ್ಲಿಕೇಶನ್ ಕ್ಯಾಶ್ ತೆರವುಗೊಳಿಸಿ',
        description: 'ಹಳೆಯ ಶೆಡ್ಯೂಲ್ ಕ್ಯಾಶ್ ಕೀಗಳನ್ನು ತೆಗೆದುಹಾಕಿ.',
        benefit: 'ಕಡಿಮೆ ಅಪಾಯದ ತ್ವರಿತ ರಿಫ್ರೆಶ್.',
        risk: 'ಇದು ಮುಖ್ಯ DB ಅಥವಾ ನೆಟ್‌ವರ್ಕ್ ಸಮಸ್ಯೆಯನ್ನು ಸರಿಪಡಿಸುವುದಿಲ್ಲ.',
        predictedOutcome: 'ಅಂದಾಜು: ಮುಖ್ಯ DB ವಿಳಂಬದ ಮೇಲೆ ಕನಿಷ್ಠ ಪರಿಣಾಮ.',
        changeSummary: 'ಸಿಮ್ಯುಲೇಟೆಡ್ ಕ್ಯಾಶ್ ನಮೂದುಗಳನ್ನು ತೆರವುಗೊಳಿಸುತ್ತದೆ.',
      },
      rollback: {
        title: 'ಹಿಂದಿನ ಆವೃತ್ತಿಗೆ ರೋಲ್‌ಬ್ಯಾಕ್ ಮಾಡಿ',
        description: 'ಇತ್ತೀಚಿನ ಬದಲಾವಣೆಯನ್ನು ಹಿಂದಿನ ಸ್ಥಿರ ಆವೃತ್ತಿಗೆ ಹಿಂತಿರುಗಿಸಿ.',
        benefit: 'ಹೊಸ ಕಾನ್ಫಿಗರೇಶನ್ ದೋಷಗಳನ್ನು ತೆಗೆದುಹಾಕುತ್ತದೆ.',
        risk: 'ಸಣ್ಣ ಇತ್ತೀಚಿನ ಸುಧಾರಣೆಗಳು ಹಿಂತಿರುಗುತ್ತವೆ.',
        predictedOutcome: 'ಅಂದಾಜು: ಇತ್ತೀಚಿನ ಬಿಡುಗಡೆಯಿಂದ ಸಮಸ್ಯೆ ಬಂದಿದ್ದರೆ ಸುಧಾರಿಸುತ್ತದೆ.',
        changeSummary: 'ಹಿಂದಿನ ಸ್ಥಿರ ಡಿಪ್ಲಾಯ್‌ಮೆಂಟ್ ಅನ್ನು ಮರುಸ್ಥಾಪಿಸುತ್ತದೆ.',
      },
    },
  };

  return dict[language] || dict.en;
}

function getDeterministicDiagnosis(
  scenarioId: ScenarioId,
  services: SimulatedService[],
  logs: LogEntry[],
  similarIncidents: IncidentRecord[],
  language: LanguageCode,
  fallbackNotice?: string
): DiagnosisResult {
  const fixOptions = buildFixOptionsCatalog(scenarioId, language);
  const similarIds = similarIncidents
    .filter((i) => i.scenarioId === scenarioId)
    .slice(0, 2)
    .map((i) => i.id);

  const db = services.find((s) => s.id === 'database');
  const api = services.find((s) => s.id === 'api');
  const notif = services.find((s) => s.id === 'notification');
  const net = services.find((s) => s.id === 'network');

  const topLogs = logs.slice(0, 3).map((l) => `[${l.serviceName}] ${l.message}`);

  const localizedContent: Record<
    LanguageCode,
    Record<
      ScenarioId,
      {
        summary: string;
        plainLanguageCause: string;
        simplerExplanation: string;
        urgencyReason: string;
        rootName: string;
        investigationSteps: string[];
      }
    >
  > = {
    en: {
      'db-delay': {
        summary: `Database Service response time spiked to ${db?.responseTimeMs ?? 1920}ms, creating downstream latency across Appointment API and Appointment Web App.`,
        plainLanguageCause:
          'The appointment system is slow because the Database Service is responding slowly due to simulated storage lock contention.',
        simplerExplanation:
          'Imagine the hospital reception desk calling a central records room that is stuck checking one heavy drawer. Everyone waiting for an appointment slot gets delayed until we switch to the fast backup records room (standby replica).',
        urgencyReason: 'Simulated outpatient booking screens are timing out above 2 seconds.',
        rootName: 'Database Service',
        investigationSteps: [],
      },
      'high-cpu': {
        summary: `Appointment API CPU utilization reached ${api?.cpuPercent ?? 96}%, throttling simulated appointment scheduling requests.`,
        plainLanguageCause:
          'The Appointment API is overloaded because its compute instances hit near-100% CPU during burst traffic.',
        simplerExplanation:
          'Only two computer workers are handling a sudden rush of morning check-ins. Adding two more workers immediately splits the queue so booking stays fast.',
        urgencyReason: 'High latency and elevated HTTP 503 retries on booking endpoints.',
        rootName: 'Appointment API',
        investigationSteps: [],
      },
      'memory-leak': {
        summary: `Notification Service memory climbed to ${notif?.memoryPercent ?? 95}%, stalling simulated SMS and email appointment reminders.`,
        plainLanguageCause:
          'The Notification Service has a memory leak that filled up its RAM and slowed down outgoing reminder delivery.',
        simplerExplanation:
          'The reminder sender kept holding onto old message notes instead of clearing its desk. A clean rolling restart empties its memory safely.',
        urgencyReason: 'Reminder queue backlog growing, though live booking portals stay online.',
        rootName: 'Notification Service',
        investigationSteps: [],
      },
      'network-failure': {
        summary: `Hospital Network Gateway packet loss and ${net?.responseTimeMs ?? 920}ms jitter caused cascading alerts across 5 dependent services.`,
        plainLanguageCause:
          'Multiple services failed at once because the Hospital Network Gateway is dropping packets. All downstream alerts share this single network root cause.',
        simplerExplanation:
          'Think of the Network Gateway as the main hallway connecting every hospital office. When that hallway gets blocked, every room seems unreachable at once—fixing the gateway restores all rooms together.',
        urgencyReason: 'Multi-service cascade impacting Web App, API, Auth, Database, and Notifications.',
        rootName: 'Hospital Network Gateway',
        investigationSteps: [],
      },
      'unknown-anomaly': {
        summary: 'Intermittent micro-spikes observed across telemetry without a clear single failing service.',
        plainLanguageCause: "I can't determine the cause. Please investigate.",
        simplerExplanation:
          'The warning signs are weak and scattered across different parts of the system, so guessing a fix could cause unnecessary disruption. A human engineer should inspect live traces first.',
        urgencyReason: 'Minor intermittent jitter with conflicting log signals.',
        rootName: 'Unknown / Inconclusive',
        investigationSteps: [
          'Inspect raw packet captures on Hospital Network Gateway for transient micro-bursts.',
          'Check scheduled batch jobs or simulated maintenance scripts running on Database Service.',
          'Compare current telemetry baseline with the last 24h incident history before taking action.',
        ],
      },
    },
    ta: {
      'db-delay': {
        summary: `Database Service பதில் நேரம் ${db?.responseTimeMs ?? 1920}ms ஆக உயர்ந்ததால் Appointment API மற்றும் Web App மெதுவாகியுள்ளன.`,
        plainLanguageCause: 'தரவுத்தள சேவை (Database Service) மிகவும் மெதுவாகப் பதிலளிப்பதால் முன்பதிவு அமைப்பு தாமதமாகிறது.',
        simplerExplanation:
          'மருத்துவமனை வரவேற்புப் பிரிவு ஒரு மையப் பதிவேட்டு அறையைத் தொடர்பு கொள்கிறது; அங்கு கோப்புகள் தேங்கியுள்ளதால் எல்லா திரைகளும் காத்திருக்கின்றன. துணை தரவுத்தளத்திற்கு (Replica) மாறினால் உடனே சரியாகும்.',
        urgencyReason: 'மாதிரி நோயாளி முன்பதிவுத் திரைகள் 2 வினாடிகளுக்கு மேல் தாமதமாகின்றன.',
        rootName: 'Database Service',
        investigationSteps: [],
      },
      'high-cpu': {
        summary: `Appointment API CPU பயன்பாடு ${api?.cpuPercent ?? 96}% ஐ எட்டியதால் முன்பதிவுக் கோரிக்கைகள் தேங்கியுள்ளன.`,
        plainLanguageCause: 'அதிகப் படியான போக்குவரத்தால் Appointment API சேவையகத்தின் CPU முழுமையாக நிரம்பிவிட்டது.',
        simplerExplanation:
          'காலை நேரக் கூட்டத்தை இரண்டு சேவையகங்கள் மட்டுமே சமாளிக்கின்றன. மேலும் இரண்டு சேவையகங்களைச் சேர்த்தால் வேலை உடனே வேகமாகும்.',
        urgencyReason: 'API தாமதம் மற்றும் 503 பிழைகள் அதிகரித்துள்ளன.',
        rootName: 'Appointment API',
        investigationSteps: [],
      },
      'memory-leak': {
        summary: `Notification Service நினைவகம் ${notif?.memoryPercent ?? 95}% ஆக உயர்ந்ததால் SMS/மின்னஞ்சல் நினைவூட்டல்கள் தேங்கியுள்ளன.`,
        plainLanguageCause: 'நினைவூட்டல் சேவையில் நினைவகக் கசிவு (Memory Leak) ஏற்பட்டதால் நினைவகம் நிரம்பிவிட்டது.',
        simplerExplanation:
          'பழைய தகவல் குறிப்புகளை அழிக்காமல் சேவை வைத்திருந்ததால் இடம் நிரம்பிவிட்டது. சேவையை மறுதொடக்கம் செய்தால் சரியாகிவிடும்.',
        urgencyReason: 'நினைவூட்டல் வரிசை தாமதமாகிறது; முன்பதிவுப் பக்கம் இயங்குகிறது.',
        rootName: 'Notification Service',
        investigationSteps: [],
      },
      'network-failure': {
        summary: `Hospital Network Gateway பிழையால் 5 சேவைகளிலும் ஒரே நேரத்தில் எச்சரிக்கைகள் எழுந்துள்ளன.`,
        plainLanguageCause: 'மருத்துவமனை பிணைய நுழைவாயில் (Network Gateway) பழுதடைந்ததால் பல சேவைகள் ஒரே நேரத்தில் பாதிக்கப்பட்டுள்ளன.',
        simplerExplanation:
          'அனைத்து அலுவலகங்களையும் இணைக்கும் முதன்மை நடைபாதை அடைபட்டுள்ளது. பிணைய நுழைவாயிலைச் சரிசெய்தால் அனைத்துச் சேவைகளும் ஒன்றாக மீளும்.',
        urgencyReason: 'பல சேவைகள் ஒரே நேரத்தில் துண்டிக்கப்பட்டுள்ளன.',
        rootName: 'Hospital Network Gateway',
        investigationSteps: [],
      },
      'unknown-anomaly': {
        summary: 'தெளிவான ஒரே காரணம் இல்லாமல் சிறிய அளவிலான தடுமாற்றங்கள் காணப்படுகின்றன.',
        plainLanguageCause: 'காரணத்தை உறுதியாகக் கணிக்க முடியவில்லை. தயவுசெய்து மனிதப் பொறியாளர் ஆய்வு செய்யவும்.',
        simplerExplanation:
          'ஆதாரங்கள் போதிய அளவு வலுவாக இல்லை. யூகித்து நடவடிக்கை எடுப்பதை விட நேரடியாகப் பதிவுகளைச் சரிபார்ப்பது பாதுகாப்பானது.',
        urgencyReason: 'குறைந்த மற்றும் தெளிவற்ற அறிகுறிகள்.',
        rootName: 'தெரியவில்லை',
        investigationSteps: [
          'Hospital Network Gateway-இல் பாக்கெட் பதிவுகளைச் சரிபார்க்கவும்.',
          'Database Service-இல் பின்னணிப் பணிகள் ஓடுகிறதா எனப் பார்க்கவும்.',
          'முந்தைய 24 மணி நேரப் பதிவுகளுடன் ஒப்பிடவும்.',
        ],
      },
    },
    hi: {
      'db-delay': {
        summary: `Database Service का रिस्पॉन्स समय ${db?.responseTimeMs ?? 1920}ms तक बढ़ गया है, जिससे API और Web App धीमे हो गए हैं।`,
        plainLanguageCause: 'अपॉइंटमेंट सिस्टम धीमा है क्योंकि Database Service बहुत धीमी प्रतिक्रिया दे रही है।',
        simplerExplanation:
          'जैसे मुख्य रिकॉर्ड रूम में भीड़ लगने से रिसेप्शन डेस्क पर इंतजार बढ़ जाता है, वैसे ही डेटाबेस धीमा होने से पूरा पोर्टल अटक गया है। स्टैंडबाय रेप्लिका पर स्विच करने से यह तुरंत ठीक हो जाएगा।',
        urgencyReason: 'सिम्युलेटेड बुकिंग स्क्रीन 2 सेकंड से अधिक समय ले रही हैं।',
        rootName: 'Database Service',
        investigationSteps: [],
      },
      'high-cpu': {
        summary: `Appointment API का CPU उपयोग ${api?.cpuPercent ?? 96}% तक पहुंच गया है।`,
        plainLanguageCause: 'अचानक बढ़े ट्रैफिक के कारण Appointment API सर्वर का CPU पूरी तरह व्यस्त है।',
        simplerExplanation:
          'सिर्फ दो सर्वर सारा लोड संभाल रहे हैं। दो और सर्वर जोड़ने से काम तुरंत बंट जाएगा।',
        urgencyReason: 'API लेटेंसी और 503 त्रुटियां बढ़ गई हैं।',
        rootName: 'Appointment API',
        investigationSteps: [],
      },
      'memory-leak': {
        summary: `Notification Service की मेमोरी ${notif?.memoryPercent ?? 95}% तक भर गई है।`,
        plainLanguageCause: 'मेमोरी लीक के कारण SMS/ईमेल रिमाइंडर सेवा धीमी हो गई है।',
        simplerExplanation:
          'रिमाइंडर सेवा पुरानी मेमोरी खाली नहीं कर रही है। एक रोलिंग रीस्टार्ट इसे साफ कर देगा।',
        urgencyReason: 'रिमाइंडर कतार रुकी हुई है।',
        rootName: 'Notification Service',
        investigationSteps: [],
      },
      'network-failure': {
        summary: 'Hospital Network Gateway में खराबी के कारण 5 सेवाएं एक साथ प्रभावित हुई हैं।',
        plainLanguageCause: 'नेटवर्क गेटवे में पैकेट लॉस के कारण कई सेवाएं एक साथ विफल हो रही हैं।',
        simplerExplanation:
          'मुख्य नेटवर्क रास्ता बंद होने से सभी विभागों का संपर्क टूट गया है। गेटवे ठीक होते ही सभी सेवाएं बहाल हो जाएंगी।',
        urgencyReason: 'मल्टी-सर्विस कैस्केड आउटेज।',
        rootName: 'Hospital Network Gateway',
        investigationSteps: [],
      },
      'unknown-anomaly': {
        summary: 'स्पष्ट मूल कारण के बिना हल्का उतार-चढ़ाव देखा गया है।',
        plainLanguageCause: 'मैं कारण निर्धारित नहीं कर सकता। कृपया जांच करें।',
        simplerExplanation:
          'सबूत कमजोर और अस्पष्ट हैं, इसलिए बिना जांच के कोई बदलाव करना सुरक्षित नहीं है।',
        urgencyReason: 'अस्पष्ट टेलीमेट्री संकेत।',
        rootName: 'अज्ञात',
        investigationSteps: [
          'Hospital Network Gateway पर पैकेट ट्रेस जांचें।',
          'Database Service में शेड्यूल्ड जॉब्स की जांच करें।',
          'पिछली घटनाओं से बेसलाइन की तुलना करें।',
        ],
      },
    },
    te: {
      'db-delay': {
        summary: `Database Service ప్రతిస్పందన సమయం ${db?.responseTimeMs ?? 1920}msకి పెరగడంతో API మరియు Web App నెమ్మదించాయి.`,
        plainLanguageCause: 'Database Service నెమ్మదిగా స్పందిస్తున్నందున అపాయింట్‌మెంట్ సిస్టమ్ ఆలస్యమవుతోంది.',
        simplerExplanation:
          'ప్రధాన రికార్డ్స్ గది నెమ్మదిగా పనిచేయడం వల్ల రిసెప్షన్‌లో అందరూ వేచి ఉండాల్సి వస్తోంది. బ్యాకప్ రెప్లికాకు మారితే వేగం వెంటనే తిరిగి వస్తుంది.',
        urgencyReason: 'బుకింగ్ స్క్రీన్లు 2 సెకన్లకు పైగా ఆలస్యమవుతున్నాయి.',
        rootName: 'Database Service',
        investigationSteps: [],
      },
      'high-cpu': {
        summary: `Appointment API CPU వినియోగం ${api?.cpuPercent ?? 96}%కి చేరింది.`,
        plainLanguageCause: 'అధిక ట్రాఫిక్ కారణంగా Appointment API CPU నిండిపోయింది.',
        simplerExplanation: 'రెండు సర్వర్లపైనే భారం పడుతోంది. మరో రెండు సర్వర్లు జోడిస్తే సమస్య తీరుతుంది.',
        urgencyReason: 'API ఆలస్యం మరియు 503 లోపాలు పెరిగాయి.',
        rootName: 'Appointment API',
        investigationSteps: [],
      },
      'memory-leak': {
        summary: `Notification Service మెమరీ ${notif?.memoryPercent ?? 95}%కి చేరింది.`,
        plainLanguageCause: 'మెమరీ లీక్ వల్ల SMS/ఇమెయిల్ రిమైండర్లు ఆగిపోయాయి.',
        simplerExplanation: 'పాత మెమరీ ఖాళీ కాకపోవడం వల్ల సర్వీస్ నెమ్మదించింది. రీస్టార్ట్ చేస్తే సరిపోతుంది.',
        urgencyReason: 'రిమైండర్ క్యూ ఆలస్యమవుతోంది.',
        rootName: 'Notification Service',
        investigationSteps: [],
      },
      'network-failure': {
        summary: 'Hospital Network Gateway వైఫల్యం వల్ల 5 సేవలు ఒకేసారి ప్రభావితమయ్యాయి.',
        plainLanguageCause: 'నెట్‌వర్క్ గేట్‌వే సమస్య వల్ల అన్ని అనుబంధ సేవలు ఒకేసారి నిలిచిపోయాయి.',
        simplerExplanation: 'ప్రధాన నెట్‌వర్క్ మార్గం బ్లాక్ అయింది. గేట్‌వేని సరిచేస్తే అన్నీ పనిచేస్తాయి.',
        urgencyReason: 'బహుళ సేవల ప్రభావం.',
        rootName: 'Hospital Network Gateway',
        investigationSteps: [],
      },
      'unknown-anomaly': {
        summary: 'స్పష్టమైన ఆధారం లేకుండా స్వల్ప అస్థిరత కనిపిస్తోంది.',
        plainLanguageCause: 'కారణాన్ని నేను నిర్ధారించలేను. దయచేసి పరిశీలించండి.',
        simplerExplanation: 'ఆధారాలు బలహీనంగా ఉన్నాయి కాబట్టి అంచనా వేయడం సురక్షితం కాదు.',
        urgencyReason: 'అస్పష్టమైన లాగ్ సంకేతాలు.',
        rootName: 'తెలియదు',
        investigationSteps: [
          'Hospital Network Gateway ప్యాకెట్ లాగ్స్ తనిఖీ చేయండి.',
          'Database Service బ్యాక్‌గ్రౌండ్ జాబ్స్ చూడండి.',
          'గత 24 గంటల బేస్‌లైన్‌తో పోల్చండి.',
        ],
      },
    },
    ml: {
      'db-delay': {
        summary: `Database Service പ്രതികരണ സമയം ${db?.responseTimeMs ?? 1920}ms ആയി ഉയർന്നതിനാൽ API-യും Web App-ഉം മന്ദഗതിയിലായി.`,
        plainLanguageCause: 'Database Service സാവധാനം പ്രതികരിക്കുന്നതിനാൽ അപ്പോയിന്റ്‌മെന്റ് സിസ്റ്റം മന്ദഗതിയിലാണ്.',
        simplerExplanation:
          'പ്രധാന റെക്കോർഡ്സ് മുറിയിൽ തിരക്ക് കൂടിയതുപോലെയാണിത്. സ്റ്റാൻഡ്‌ബൈ റെപ്ലിക്കയിലേക്ക് മാറ്റിയാൽ വേഗത ഉടൻ തിരികെ കിട്ടും.',
        urgencyReason: 'ബുക്കിംഗ് പേജുകൾ 2 സെക്കൻഡിലധികം വൈകുന്നു.',
        rootName: 'Database Service',
        investigationSteps: [],
      },
      'high-cpu': {
        summary: `Appointment API CPU ഉപയോഗം ${api?.cpuPercent ?? 96}% ആയി ഉയർന്നു.`,
        plainLanguageCause: 'അമിത ട്രാഫിക് കാരണം Appointment API സെർവർ CPU നിറഞ്ഞിരിക്കുകയാണ്.',
        simplerExplanation: 'രണ്ട് സെർവറുകൾ മാത്രമാണ് ഇപ്പോൾ പ്രവർത്തിക്കുന്നത്. രണ്ട് സെർവറുകൾ കൂടി ചേർത്താൽ പ്രശ്നം തീരും.',
        urgencyReason: 'ഉയർന്ന API ലേറ്റൻസിയും 503 പിഴവുകളും.',
        rootName: 'Appointment API',
        investigationSteps: [],
      },
      'memory-leak': {
        summary: `Notification Service മെമ്മറി ${notif?.memoryPercent ?? 95}% ആയി ഉയർന്നു.`,
        plainLanguageCause: 'മെമ്മറി ചോർച്ച കാരണം SMS/ഇമെയിൽ റിമൈൻഡറുകൾ തടസ്സപ്പെട്ടു.',
        simplerExplanation: 'പഴയ മെമ്മറി നീക്കം ചെയ്യാത്തതാണ് കാരണം. സർവീസ് റീസ്റ്റാർട്ട് ചെയ്താൽ ശരിയാകും.',
        urgencyReason: 'റിമൈൻഡർ ക്യൂ വൈകുന്നു.',
        rootName: 'Notification Service',
        investigationSteps: [],
      },
      'network-failure': {
        summary: 'Hospital Network Gateway തകരാർ കാരണം 5 സേവനങ്ങളെ ഒരുമിച്ച് ബാധിച്ചു.',
        plainLanguageCause: 'നെറ്റ്‌വർക്ക് ഗേറ്റ്‌വേയിലെ തകരാറാണ് എല്ലാ അലേർട്ടുകൾക്കും കാരണം.',
        simplerExplanation: 'പ്രധാന നെറ്റ്‌വർക്ക് പാത തടസ്സപ്പെട്ടിരിക്കുന്നു. ഗേറ്റ്‌വേ ശരിയാക്കിയാൽ എല്ലാം പ്രവർത്തിക്കും.',
        urgencyReason: 'ഒന്നിലധികം സേവനങ്ങൾ തടസ്സപ്പെട്ടു.',
        rootName: 'Hospital Network Gateway',
        investigationSteps: [],
      },
      'unknown-anomaly': {
        summary: 'വ്യക്തമായ കാരണമില്ലാതെ ചെറിയ വ്യതിയാനങ്ങൾ കാണുന്നു.',
        plainLanguageCause: 'കാരണം നിർണ്ണയിക്കാൻ കഴിയുന്നില്ല. ദയവായി പരിശോധിക്കുക.',
        simplerExplanation: 'തെളിവുകൾ വ്യക്തമല്ലാത്തതിനാൽ ഊഹിക്കുന്നത് സുരക്ഷിതമല്ല.',
        urgencyReason: 'അവ്യക്തമായ സിഗ്നലുകൾ.',
        rootName: 'അജ്ഞാതം',
        investigationSteps: [
          'Hospital Network Gateway പാക്കറ്റ് ലോഗുകൾ പരിശോധിക്കുക.',
          'Database Service ബാച്ച് ജോലികൾ പരിശോധിക്കുക.',
          'കഴിഞ്ഞ 24 മണിക്കൂറിലെ ഡാറ്റയുമായി താരതമ്യം ചെയ്യുക.',
        ],
      },
    },
    kn: {
      'db-delay': {
        summary: `Database Service ಪ್ರತಿಕ್ರಿಯೆ ಸಮಯ ${db?.responseTimeMs ?? 1920}ms ಗೆ ಏರಿಕೆಯಾದ್ದರಿಂದ API ಮತ್ತು Web App ನಿಧಾನವಾಗಿವೆ.`,
        plainLanguageCause: 'Database Service ನಿಧಾನವಾಗಿ ಪ್ರತಿಕ್ರಿಯಿಸುತ್ತಿರುವುದರಿಂದ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ವ್ಯವಸ್ಥೆ ನಿಧಾನವಾಗಿದೆ.',
        simplerExplanation:
          'ಮುಖ್ಯ ದಾಖಲೆಗಳ ಕೊಠಡಿ ನಿಧಾನವಾಗಿರುವುದರಿಂದ ಎಲ್ಲಾ ಕೌಂಟರ್‌ಗಳು ಕಾಯಬೇಕಾಗಿದೆ. ಬ್ಯಾಕಪ್ ರೆಪ್ಲಿಕಾಗೆ ಬದಲಾಯಿಸಿದರೆ ತಕ್ಷಣ ಸರಿಹೋಗುತ್ತದೆ.',
        urgencyReason: 'ಬುಕಿಂಗ್ ಪರದೆಗಳು 2 ಸೆಕೆಂಡಿಗಿಂತ ಹೆಚ್ಚು ವಿಳಂಬವಾಗುತ್ತಿವೆ.',
        rootName: 'Database Service',
        investigationSteps: [],
      },
      'high-cpu': {
        summary: `Appointment API CPU ಬಳಕೆ ${api?.cpuPercent ?? 96}% ತಲುಪಿದೆ.`,
        plainLanguageCause: 'ಹೆಚ್ಚಿದ ಟ್ರಾಫಿಕ್‌ನಿಂದ Appointment API CPU ಸಂಪೂರ್ಣವಾಗಿ ತುಂಬಿದೆ.',
        simplerExplanation: 'ಕೇವಲ ಎರಡು ಸರ್ವರ್‌ಗಳು ಕೆಲಸ ಮಾಡುತ್ತಿವೆ. ಇನ್ನೂ ಎರಡು ಸರ್ವರ್‌ಗಳನ್ನು ಸೇರಿಸಿದರೆ ವೇಗವಾಗುತ್ತದೆ.',
        urgencyReason: 'ಹೆಚ್ಚಿನ API ವಿಳಂಬ ಮತ್ತು 503 ದೋಷಗಳು.',
        rootName: 'Appointment API',
        investigationSteps: [],
      },
      'memory-leak': {
        summary: `Notification Service ಮೆಮೊರಿ ${notif?.memoryPercent ?? 95}% ತಲುಪಿದೆ.`,
        plainLanguageCause: 'ಮೆಮೊರಿ ಸೋರಿಕೆಯಿಂದ SMS/ಇಮೇಲ್ ಜ್ಞಾಪನೆಗಳು ಸ್ಥಗಿತಗೊಂಡಿವೆ.',
        simplerExplanation: 'ಹಳೆಯ ಮೆಮೊರಿ ಖಾಲಿಯಾಗದೆ ಜಾಗ ತುಂಬಿದೆ. ರಿಸ್ಟಾರ್ಟ್ ಮಾಡಿದರೆ ಸರಿಹೋಗುತ್ತದೆ.',
        urgencyReason: 'ಜ್ಞಾಪನೆ ಸರತಿ ಸಾಲು ವಿಳಂಬವಾಗಿದೆ.',
        rootName: 'Notification Service',
        investigationSteps: [],
      },
      'network-failure': {
        summary: 'Hospital Network Gateway ದೋಷದಿಂದ 5 ಸೇವೆಗಳು ಒಟ್ಟಿಗೆ ವಿಫಲವಾಗಿವೆ.',
        plainLanguageCause: 'ನೆಟ್‌ವರ್ಕ್ ಗೇಟ್‌ವೇ ಪ್ಯಾಕೆಟ್ ನಷ್ಟದಿಂದ ಹಲವು ಸೇವೆಗಳು ಒಟ್ಟಿಗೆ ಪ್ರಭಾವಿತವಾಗಿವೆ.',
        simplerExplanation: 'ಮುಖ್ಯ ನೆಟ್‌ವರ್ಕ್ ದಾರಿ ತಡೆಹಿಡಿಯಲ್ಪಟ್ಟಿದೆ. ಗೇಟ್‌ವೇ ಸರಿಪಡಿಸಿದರೆ ಎಲ್ಲಾ ಸೇವೆಗಳು ಮರಳುತ್ತವೆ.',
        urgencyReason: 'ಬಹು-ಸೇವಾ ವ್ಯತ್ಯಯ.',
        rootName: 'Hospital Network Gateway',
        investigationSteps: [],
      },
      'unknown-anomaly': {
        summary: 'ಸ್ಪಷ್ಟ ಕಾರಣವಿಲ್ಲದೆ ಸಣ್ಣ ಏರಿಳಿತಗಳು ಕಂಡುಬಂದಿವೆ.',
        plainLanguageCause: 'ಕಾರಣವನ್ನು ನಿರ್ಧರಿಸಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ.',
        simplerExplanation: 'ಪುರಾವೆಗಳು ದುರ್ಬಲವಾಗಿರುವುದರಿಂದ ಊಹಿಸುವುದು ಸುರಕ್ಷಿತವಲ್ಲ.',
        urgencyReason: 'ಅಸ್ಪಷ್ಟ ಟೆಲಿಮೆಟ್ರಿ ಸಂಕೇತಗಳು.',
        rootName: 'ಅಜ್ಞಾತ',
        investigationSteps: [
          'Hospital Network Gateway ಪ್ಯಾಕೆಟ್ ಲಾಗ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
          'Database Service ಬ್ಯಾಚ್ ಕಾರ್ಯಗಳನ್ನು ನೋಡಿ.',
          'ಹಿಂದಿನ 24 ಗಂಟೆಗಳ ಡೇಟಾದೊಂದಿಗೆ ಹೋಲಿಸಿ.',
        ],
      },
    },
  };

  const entry = (localizedContent[language] || localizedContent.en)[scenarioId];

  const urgencyMap: Record<ScenarioId, UrgencyLevel> = {
    'db-delay': 'Critical',
    'network-failure': 'Critical',
    'high-cpu': 'High',
    'memory-leak': 'Medium',
    'unknown-anomaly': 'Medium',
  };

  const rootIdMap: Record<ScenarioId, ServiceId | 'unknown'> = {
    'db-delay': 'database',
    'high-cpu': 'api',
    'memory-leak': 'notification',
    'network-failure': 'network',
    'unknown-anomaly': 'unknown',
  };

  const confidenceMap: Record<ScenarioId, number> = {
    'db-delay': 94,
    'high-cpu': 92,
    'memory-leak': 90,
    'network-failure': 96,
    'unknown-anomaly': 34,
  };

  return {
    summary: entry.summary,
    plainLanguageCause: entry.plainLanguageCause,
    simplerExplanation: entry.simplerExplanation,
    confidence: confidenceMap[scenarioId],
    urgency: urgencyMap[scenarioId],
    urgencyReason: entry.urgencyReason,
    rootCauseServiceId: rootIdMap[scenarioId],
    rootCauseServiceName: entry.rootName,
    uncertain: scenarioId === 'unknown-anomaly',
    investigationSteps: entry.investigationSteps,
    evidenceSummary:
      topLogs.length > 0
        ? topLogs
        : [`Observed telemetry anomaly on ${entry.rootName}`],
    similarIncidentIds: similarIds,
    fixOptions: scenarioId === 'unknown-anomaly' ? [] : fixOptions,
    source: 'rule-based-fallback',
    language,
    fallbackNotice,
  };
}

export async function generateDiagnosis(params: {
  scenarioId: ScenarioId;
  services: SimulatedService[];
  logs: LogEntry[];
  pastIncidents: IncidentRecord[];
  language: LanguageCode;
  simulateAiFailure: boolean;
}): Promise<DiagnosisResult> {
  const { scenarioId, services, logs, pastIncidents, language, simulateAiFailure } = params;

  if (simulateAiFailure || process.env.SIMULATE_AI_FAILURE === 'true') {
    return getDeterministicDiagnosis(
      scenarioId,
      services,
      logs,
      pastIncidents,
      language,
      'AI fallback active (SIMULATE_AI_FAILURE enabled) — deterministic rule-based engine used.'
    );
  }

  const ai = getGeminiClient();
  if (!ai) {
    return getDeterministicDiagnosis(
      scenarioId,
      services,
      logs,
      pastIncidents,
      language,
      'Gemini API key not configured — deterministic rule-based engine used.'
    );
  }

  try {
    const targetLang = LANGUAGE_NAMES[language] || 'English';
    const serviceSnapshot = services.map((s) => ({
      id: s.id,
      name: s.name,
      status: s.status,
      responseTimeMs: s.responseTimeMs,
      cpuPercent: s.cpuPercent,
      memoryPercent: s.memoryPercent,
      errorRate: s.errorRate,
      affectedByCascade: s.affectedByCascade,
      dependencies: s.dependencies,
    }));

    const similarPast = pastIncidents.slice(0, 5).map((inc) => ({
      id: inc.id,
      scenarioId: inc.scenarioId,
      title: inc.title,
      approvedFixTitle: inc.approvedFixTitle,
      outcome: inc.outcome,
      diagnosisFeedback: inc.feedback?.diagnosisVote ?? null,
      fixFeedback: inc.feedback?.fixVote ?? null,
    }));

    const prompt = `You are PROJECT SENTINEL, an AI incident response advisor for a SIMULATED hospital IT appointment infrastructure (never patient care or clinical diagnosis).
Analyze the live simulated telemetry, logs, and similar past incidents, and produce a structured JSON diagnosis.
IMPORTANT RULES:
1. Write ALL user-facing text fields in ${targetLang}.
2. If scenarioId is "unknown-anomaly" or the evidence is weak/contradictory across services without a clear root cause, you MUST set "uncertain": true, set "plainLanguageCause" to the localized equivalent of "I can't determine the cause. Please investigate.", keep confidence <= 40, and provide 3 concrete "investigationSteps" instead of guessing.
3. For clear incidents ("db-delay", "high-cpu", "memory-leak", "network-failure"), set "uncertain": false and return exactly 3 fixOptions using actionType values from: "failover_replica", "scale_up", "restart", "clear_cache", "rollback" with exactly ONE marked recommended: true.
4. Reference matching past incident IDs from similarPastIncidents in "similarIncidentIds" when relevant.

Live context:
scenarioId: ${scenarioId}
services: ${JSON.stringify(serviceSnapshot)}
recentLogs: ${JSON.stringify(logs.slice(0, 8))}
similarPastIncidents: ${JSON.stringify(similarPast)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            plainLanguageCause: { type: Type.STRING },
            simplerExplanation: { type: Type.STRING },
            confidence: { type: Type.NUMBER },
            urgency: { type: Type.STRING },
            urgencyReason: { type: Type.STRING },
            rootCauseServiceId: { type: Type.STRING },
            rootCauseServiceName: { type: Type.STRING },
            uncertain: { type: Type.BOOLEAN },
            investigationSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            evidenceSummary: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            similarIncidentIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            fixOptions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  actionType: { type: Type.STRING },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  benefit: { type: Type.STRING },
                  risk: { type: Type.STRING },
                  benefitScore: { type: Type.NUMBER },
                  riskScore: { type: Type.NUMBER },
                  estimatedRecoverySec: { type: Type.NUMBER },
                  extraCostPerHourUsd: { type: Type.NUMBER },
                  recommended: { type: Type.BOOLEAN },
                  predictedOutcome: { type: Type.STRING },
                  changeSummary: { type: Type.STRING },
                },
                required: [
                  'actionType',
                  'title',
                  'description',
                  'benefit',
                  'risk',
                  'benefitScore',
                  'riskScore',
                  'estimatedRecoverySec',
                  'extraCostPerHourUsd',
                  'recommended',
                  'predictedOutcome',
                  'changeSummary',
                ],
              },
            },
          },
          required: [
            'summary',
            'plainLanguageCause',
            'simplerExplanation',
            'confidence',
            'urgency',
            'urgencyReason',
            'rootCauseServiceId',
            'rootCauseServiceName',
            'uncertain',
            'investigationSteps',
            'evidenceSummary',
            'similarIncidentIds',
            'fixOptions',
          ],
        },
      },
    });

    const raw = (response.text ?? '').trim();
    if (!raw) throw new Error('Empty Gemini diagnosis response');
    const parsed = JSON.parse(raw) as Omit<DiagnosisResult, 'source' | 'language'>;

    const validActionTypes: FixActionType[] = [
      'failover_replica',
      'scale_up',
      'restart',
      'clear_cache',
      'rollback',
    ];
    const validUrgency: UrgencyLevel[] = ['Critical', 'High', 'Medium', 'Low'];
    const normalizedUrgency: UrgencyLevel = validUrgency.includes(parsed.urgency as UrgencyLevel)
      ? (parsed.urgency as UrgencyLevel)
      : scenarioId === 'db-delay' || scenarioId === 'network-failure'
        ? 'Critical'
        : 'High';

    const safeFixOptions: FixOption[] = parsed.uncertain
      ? []
      : (parsed.fixOptions || []).slice(0, 3).map((opt, idx) => {
          const action: FixActionType = validActionTypes.includes(opt.actionType as FixActionType)
            ? (opt.actionType as FixActionType)
            : buildFixOptionsCatalog(scenarioId, language)[idx]?.actionType ?? 'restart';
          return {
            id: `fix-${action}-${idx}`,
            actionType: action,
            title: opt.title,
            description: opt.description,
            benefit: opt.benefit,
            risk: opt.risk,
            benefitScore: Math.max(5, Math.min(100, Math.round(opt.benefitScore))),
            riskScore: Math.max(5, Math.min(100, Math.round(opt.riskScore))),
            estimatedRecoverySec: Math.max(5, Math.round(opt.estimatedRecoverySec)),
            extraCostPerHourUsd: Math.max(0, Number(opt.extraCostPerHourUsd.toFixed(2))),
            recommended: Boolean(opt.recommended),
            risky: action === 'restart' || action === 'failover_replica' || action === 'scale_up',
            predictedOutcome: opt.predictedOutcome,
            changeSummary: opt.changeSummary,
          };
        });

    if (!parsed.uncertain && safeFixOptions.length > 0 && !safeFixOptions.some((f) => f.recommended)) {
      safeFixOptions[0].recommended = true;
    }

    return {
      ...parsed,
      confidence: Math.max(10, Math.min(99, Math.round(parsed.confidence))),
      urgency: normalizedUrgency,
      fixOptions: safeFixOptions,
      source: 'gemini',
      language,
    };
  } catch (err) {
    console.warn('Gemini diagnosis failed, switching to rule-based fallback:', err);
    return getDeterministicDiagnosis(
      scenarioId,
      services,
      logs,
      pastIncidents,
      language,
      'Gemini API unreachable — deterministic rule-based fallback used seamlessly.'
    );
  }
}

export async function generateOpsChatReply(params: {
  question: string;
  language: LanguageCode;
  services: SimulatedService[];
  activeIncident: IncidentRecord | null;
  recentLogs: LogEntry[];
  recentTrends?: TrendDayBucket[];
  history?: ConversationTurn[];
  simulateAiFailure: boolean;
}): Promise<{ reply: string; source: 'gemini' | 'rule-based-fallback' }> {
  const {
    question,
    language,
    services,
    activeIncident,
    recentLogs,
    recentTrends = [],
    history = [],
    simulateAiFailure,
  } = params;

  const trendTotals = recentTrends.reduce(
    (acc, day) => ({
      dbDelay: acc.dbDelay + day.dbDelay,
      highCpu: acc.highCpu + day.highCpu,
      memoryLeak: acc.memoryLeak + day.memoryLeak,
      networkFailure: acc.networkFailure + day.networkFailure,
      unknownAnomaly: acc.unknownAnomaly + day.unknownAnomaly,
      total: acc.total + day.total,
    }),
    { dbDelay: 0, highCpu: 0, memoryLeak: 0, networkFailure: 0, unknownAnomaly: 0, total: 0 }
  );

  const fallbackReply = (): { reply: string; source: 'rule-based-fallback' } => {
    const affected = services.filter((s) => s.status !== 'healthy');
    const affectedNames = affected.map((s) => `${s.name} (${s.responseTimeMs}ms)`);
    const q = question.toLowerCase();

    // Handle 30-day trends / recurring weakness questions even when system is healthy
    if (
      q.includes('trend') ||
      q.includes('30') ||
      q.includes('recurr') ||
      q.includes('weakness') ||
      q.includes('frequent') ||
      q.includes('history')
    ) {
      const topEntry = [
        { name: 'Database Delay', count: trendTotals.dbDelay },
        { name: 'High CPU', count: trendTotals.highCpu },
        { name: 'Memory Leak', count: trendTotals.memoryLeak },
        { name: 'Network Failure', count: trendTotals.networkFailure },
      ].sort((a, b) => b.count - a.count)[0];

      const trendReplies: Record<LanguageCode, string> = {
        en: `Over the last 30 days there were ${trendTotals.total} simulated incidents. The most frequent weakness is ${topEntry.name} (${topEntry.count} occurrences), followed by High CPU (${trendTotals.highCpu}) and Memory Leak (${trendTotals.memoryLeak}).`,
        ta: `கடந்த 30 நாட்களில் ${trendTotals.total} நிகழ்வுகள் பதிவாகியுள்ளன. இதில் ${topEntry.name} (${topEntry.count} முறை) முதன்மையான தொடர் பலவீனமாக உள்ளது.`,
        hi: `पिछले 30 दिनों में ${trendTotals.total} घटनाएं दर्ज हुई हैं। सबसे प्रमुख कमज़ोरी ${topEntry.name} (${topEntry.count} बार) रही है।`,
        te: `గత 30 రోజులలో ${trendTotals.total} సంఘటనలు నమోదయ్యాయి. అత్యధికంగా ${topEntry.name} (${topEntry.count} సార్లు) పునరావృతమైంది.`,
        ml: `കഴിഞ്ഞ 30 ദിവസത്തിനുള്ളിൽ ${trendTotals.total} സംഭവങ്ങൾ രേഖപ്പെടുത്തി. ഏറ്റവും കൂടുതൽ ആവർത്തിച്ചത് ${topEntry.name} (${topEntry.count} തവണ) ആണ്.`,
        kn: `ಕಳೆದ 30 ದಿನಗಳಲ್ಲಿ ${trendTotals.total} ಘಟನೆಗಳು ದಾಖಲಾಗಿವೆ. ಅತಿ ಹೆಚ್ಚು ಪುನರಾವರ್ತನೆಯಾದದ್ದು ${topEntry.name} (${topEntry.count} ಬಾರಿ).`,
      };
      return { reply: trendReplies[language] || trendReplies.en, source: 'rule-based-fallback' };
    }

    if (!activeIncident || activeIncident.status === 'resolved') {
      const db = services.find((s) => s.id === 'database');
      const api = services.find((s) => s.id === 'api');
      const net = services.find((s) => s.id === 'network');

      if (q.includes('cpu') || q.includes('mem') || q.includes('latency') || q.includes('metric') || q.includes('status')) {
        return {
          reply: `Live telemetry: all 6 services are healthy. API ${api?.responseTimeMs ?? 34}ms (${api?.cpuPercent ?? 28}% CPU), Database ${db?.responseTimeMs ?? 21}ms (${db?.memoryPercent ?? 48}% RAM), Network ${net?.responseTimeMs ?? 12}ms (${net?.errorRate ?? 0}% err).`,
          source: 'rule-based-fallback',
        };
      }

      const resolvedNote =
        activeIncident?.status === 'resolved'
          ? ` Last incident ${activeIncident.id} was resolved via "${activeIncident.approvedFixTitle}" (${activeIncident.mttrSeconds ?? 24}s MTTR).`
          : '';

      const healthyMsgs: Record<LanguageCode, string> = {
        en: `All 6 simulated hospital IT services are currently healthy (API ${api?.responseTimeMs ?? 34}ms, Database ${db?.responseTimeMs ?? 21}ms).${resolvedNote} Trigger any Chaos Lab scenario or inspect the 30-day Recent Trends chart (${trendTotals.total} historical events).`,
        ta: `தற்போது 6 மாதிரி மருத்துவமனை IT சேவைகளும் சீராக இயங்குகின்றன (API ${api?.responseTimeMs ?? 34}ms, Database ${db?.responseTimeMs ?? 21}ms). Chaos Lab மூலம் ஒரு சோதனையைத் தொடங்கலாம்.`,
        hi: `सभी 6 सिम्युलेटेड अस्पताल IT सेवाएं अभी स्वस्थ हैं (API ${api?.responseTimeMs ?? 34}ms, Database ${db?.responseTimeMs ?? 21}ms)। आप Chaos Lab से कोई परिदृश्य शुरू कर सकते हैं।`,
        te: `ప్రస్తుతం 6 సిమ్యులేటెడ్ ఆసుపత్రి IT సేవలు ఆరోగ్యంగా ఉన్నాయి (API ${api?.responseTimeMs ?? 34}ms, Database ${db?.responseTimeMs ?? 21}ms). Chaos Lab నుండి డెమో ప్రారంభించవచ్చు.`,
        ml: `നിലവിൽ 6 സിമുലേറ്റഡ് ആശുപത്രി IT സേവനങ്ങളും സാധാരണ നിലയിലാണ് (API ${api?.responseTimeMs ?? 34}ms, Database ${db?.responseTimeMs ?? 21}ms).`,
        kn: `ಪ್ರಸ್ತುತ ಎಲ್ಲಾ 6 ಸಿಮ್ಯುಲೇಟೆಡ್ ಆಸ್ಪತ್ರೆ IT ಸೇವೆಗಳು ಆರೋಗ್ಯಕರವಾಗಿವೆ (API ${api?.responseTimeMs ?? 34}ms, Database ${db?.responseTimeMs ?? 21}ms).`,
      };
      return { reply: healthyMsgs[language] || healthyMsgs.en, source: 'rule-based-fallback' };
    }

    const diag = activeIncident.diagnosis;
    const rec = diag?.fixOptions.find((f) => f.recommended);

    if (q.includes('affect') || q.includes('impact') || q.includes('down') || q.includes('which service')) {
      const impactText = affectedNames.length > 0 ? affectedNames.join(', ') : 'None currently degraded';
      return {
        reply: `Impacted services (${affected.length}): ${impactText}. Root cause: ${diag?.rootCauseServiceName ?? activeIncident.rootCauseServiceId}.`,
        source: 'rule-based-fallback',
      };
    }

    if (q.includes('cost') || q.includes('price') || q.includes('dollar') || q.includes('budget')) {
      const opts = (diag?.fixOptions ?? [])
        .map((f) => `${f.title}: +$${f.extraCostPerHourUsd.toFixed(2)}/hr`)
        .join('; ');
      return {
        reply: opts
          ? `Estimated hourly cloud costs for proposed fixes: ${opts}.`
          : 'No active automated fix cost estimates right now because human investigation is recommended.',
        source: 'rule-based-fallback',
      };
    }

    if (q.includes('why') || q.includes('simple') || q.includes('explain')) {
      return {
        reply: diag?.simplerExplanation || diag?.plainLanguageCause || activeIncident.title,
        source: 'rule-based-fallback',
      };
    }

    if (q.includes('safe') || q.includes('fix') || q.includes('recommend') || q.includes('what should')) {
      if (diag?.uncertain) {
        return {
          reply: `Evidence is inconclusive (${diag.confidence}% confidence). Human investigation is safest before running an automated fix: ${diag.investigationSteps[0] ?? 'check raw telemetry logs'}.`,
          source: 'rule-based-fallback',
        };
      }
      return {
        reply: `Safest recommended fix: "${rec?.title ?? 'Rolling Service Restart'}" — ${rec?.benefit ?? 'restores baseline'} (Risk ${rec?.riskScore ?? 25}/100, est. recovery ${rec?.estimatedRecoverySec ?? 20}s, +$${(rec?.extraCostPerHourUsd ?? 0).toFixed(2)}/hr).`,
        source: 'rule-based-fallback',
      };
    }

    if (q.includes('summar') || q.includes('status') || q.includes('detail')) {
      return {
        reply: `Incident ${activeIncident.id} (${activeIncident.urgency}): ${diag?.plainLanguageCause ?? activeIncident.title} Confidence ${diag?.confidence ?? 88}%. Impacted: ${affectedNames.join(', ') || 'None'}.`,
        source: 'rule-based-fallback',
      };
    }

    return {
      reply: `${diag?.plainLanguageCause ?? activeIncident.title} Confidence: ${diag?.confidence ?? 85}%. Affected: ${affectedNames.join(', ') || 'None'}.${rec ? ` Recommended fix: ${rec.title}.` : ''}`,
      source: 'rule-based-fallback',
    };
  };

  if (simulateAiFailure || process.env.SIMULATE_AI_FAILURE === 'true') {
    return fallbackReply();
  }

  const ai = getGeminiClient();
  if (!ai) {
    return fallbackReply();
  }

  try {
    const targetLang = LANGUAGE_NAMES[language] || 'English';
    const context = {
      services: services.map((s) => ({
        name: s.name,
        status: s.status,
        responseTimeMs: s.responseTimeMs,
        cpuPercent: s.cpuPercent,
        memoryPercent: s.memoryPercent,
        errorRate: s.errorRate,
        replicas: s.replicas,
        affectedByCascade: s.affectedByCascade,
      })),
      activeIncident: activeIncident
        ? {
            id: activeIncident.id,
            title: activeIncident.title,
            urgency: activeIncident.urgency,
            status: activeIncident.status,
            affectedServices: activeIncident.affectedServices,
            diagnosis: activeIncident.diagnosis?.plainLanguageCause,
            confidence: activeIncident.diagnosis?.confidence,
            fixOptions: activeIncident.diagnosis?.fixOptions.map((f) => ({
              title: f.title,
              recommended: f.recommended,
              riskScore: f.riskScore,
              extraCostPerHourUsd: f.extraCostPerHourUsd,
            })),
          }
        : null,
      recentTrendsSummary30d: trendTotals,
      recentLogs: recentLogs.slice(0, 6),
    };

    const transcriptText = history
      .slice(-6)
      .map((turn) => `${turn.role === 'user' ? 'Operator' : 'Sentinel'}: ${turn.content}`)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `${transcriptText ? `Recent conversation:\n${transcriptText}\n\n` : ''}Current user question: ${question}\n\nLive system context:\n${JSON.stringify(context)}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: `You are the PROJECT SENTINEL Ops Assistant for a SIMULATED hospital IT appointment infrastructure (never patient care or clinical medical advice). Answer clearly and helpfully in 2-4 concise sentences in ${targetLang}, citing exact live metrics, 30-day trends, or service names from the live context.`,
      },
    });

    const text = (response.text ?? '').trim();
    if (!text) return fallbackReply();
    return { reply: text, source: 'gemini' };
  } catch (err) {
    console.warn('Gemini chat failed, using fallback:', err);
    return fallbackReply();
  }
}

export async function generateLocalizedAlertMessage(params: {
  title: string;
  urgency: UrgencyLevel;
  cause: string;
  language: LanguageCode;
  simulateAiFailure: boolean;
}): Promise<string> {
  const { title, urgency, cause, language, simulateAiFailure } = params;
  if (language === 'en') {
    return `${urgency} alert: ${title}. ${cause}`;
  }
  if (simulateAiFailure || process.env.SIMULATE_AI_FAILURE === 'true') {
    return `${urgency}: ${cause}`;
  }
  const ai = getGeminiClient();
  if (!ai) {
    return `${urgency}: ${cause}`;
  }
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Translate this short IT operations alert into natural spoken ${LANGUAGE_NAMES[language]} in 1-2 sentences: "${urgency} alert: ${title}. ${cause}"`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    return (response.text ?? '').trim() || `${urgency}: ${cause}`;
  } catch {
    return `${urgency}: ${cause}`;
  }
}
