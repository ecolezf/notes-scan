export type Lang = 'fr' | 'ar' | 'en';

export interface Translations {
  brand: string;
  pageTitle: string;
  nav: {
    capture: string;
    table: string;
    excelReady: string;
    excelEmpty: string;
    history: string;
    admin: string;
    guide: string;
    pasteInExcel: string;
    importPhoto: string;
    logout: string;
    changePassword: string;
    roleAdmin: string;
    roleUser: string;
    themeToggleDark: string;
    themeToggleLight: string;
  };
  mobileNav: {
    capture: string;
    table: string;
    history: string;
    excel: string;
    admin: string;
    guide: string;
  };
  footer: {
    copyright: (year: number) => string;
    tagline: string;
    promoBtn: string;
    promoModalTitle: string;
    promoDownloadBtn: string;
    promoCloseBtn: string;
    promoExportTitle: string;
    promoExportPng: string;
    promoExportPdf: string;
    promoExportTxt: string;
    promoExportHtml: string;
    promoExportPrint: string;
    promoExporting: string;
    promoExportSuccess: string;
  };
  capture: {
    kicker: string;
    title: string;
    subtitle: string;
    excelSectionTitle: string;
    optionalBeforeScan: string;
    excelDetectedInfo: (cols: number, rows: number) => string;
    excelMultiSheetInfo: (sheets: number, cols: number, rows: number) => string;
    sheetSelectLabel: string;
    change: string;
    importExcelBtn: string;
    importExcelSub: string;
    choose: string;
    scaleLabel: string;
    customScaleAria: string;
    appendLabel: string;
    backToTable: string;
    tabUpload: string;
    tabCamera: string;
    rotate90: string;
    autoCrop: string;
    autoCropping: string;
    undoCrop: string;
    cropApplied: string;
    cropNoEdges: string;
    enhanceScan: string;
    enhancingScan: string;
    enhanceApplied: string;
    autoEnhanceOcr: string;
    changePhoto: string;
    previewAlt: string;
    analyzingTitle: string;
    analyzingSub: string;
    checkOrientation: string;
    identifyBtn: string;
    identifyingBtn: string;
    dropTitle: string;
    dropSub: string;
    choosePhotoBtn: string;
    retryCamera: string;
    switchCamera: string;
    capturePhotoBtn: string;
    errNotImage: string;
    errNotXlsx: string;
    errReadExcel: string;
    errRotate: string;
    errCameraUnsupported: string;
    errCameraDenied: string;
  };
  inspector: {
    noSource: string;
    importPhoto: string;
    originalDoc: string;
    zoomOut: string;
    zoomIn: string;
    rotate90: string;
    autoCrop: string;
    undoCrop: string;
    cropApplied: string;
    cropNoEdges: string;
    resetView: string;
    addPage: string;
  };
  spreadsheet: {
    unnamedClass: string;
    subjectDefault: string;
    scalePrefix: string;
    sheetDefaultTitle: string;
    copied: string;
    copyBtn: string;
    pasteInMyExcel: string;
    importExcelAndPaste: string;
    hideHeader: string;
    editHeader: string;
    metaClass: string;
    metaClassPh: string;
    metaSubject: string;
    metaSubjectPh: string;
    metaPeriod: string;
    metaPeriodPh: string;
    metaSchool: string;
    metaSchoolPh: string;
    metaTeacher: string;
    metaTeacherPh: string;
    metaScale: string;
    kpiStudents: string;
    kpiAvg: string;
    kpiMinMax: string;
    kpiPass: string;
    uncertainAlert: (count: number) => string;
    showAll: string;
    filterUncertain: string;
    validateAll: string;
    searchPh: string;
    sortOriginal: string;
    sortName: string;
    sortAvgDesc: string;
    addColumn: string;
    addStudent: string;
    selectedColumn: string;
    colScale: string;
    colCoef: string;
    deleteCol: string;
    close: string;
    thNum: string;
    thLastName: string;
    thFirstName: string;
    thAvg: string;
    thRank: string;
    thObs: string;
    noMatch: string;
    lastNamePh: string;
    firstNamePh: string;
    outOfRangeTitle: (max: number) => string;
    uncertainTitle: string;
    deleteStudentTitle: string;
    extractionNotes: string;
    newEvalPrefix: string;
    saveHistory: string;
    savedHistory: string;
    savingHistory: string;
    spellCheckBtn: string;
    spellSummaryBanner: (corrected: number, suggestions: number, unmatched: number) => string;
    applyAllSuggestions: string;
    dismissSpellBanner: string;
    spellVerifiedTitle: string;
    spellCorrectedFrom: (orig: string) => string;
    revertOcrBtn: string;
    spellSuggestionPrefix: string;
    applySuggestionTitle: string;
    spellUnmatchedHint: string;
    obsManageBtn: string;
    obsModalTitle: string;
    obsScaleSubtitle: string;
    obsScaleHeader: string;
    obsAutoApplyTitle: string;
    obsAutoApplyDesc: string;
    obsFillEmptyOnly: string;
    obsOverwriteAll: string;
    obsLangArabic: string;
    obsLangFrench: string;
    obsApplyBtn: (count: number) => string;
    obsAppliedToast: (count: number) => string;
    obsClearBtn: string;
    obsClearedToast: string;
    obsQuickPick: string;
    obsTierCount: (count: number, percent: number) => string;
  };
  dashboard: {
    title: string;
    summary: (total: number, graded: number, absent: number) => string;
    collapse: string;
    expand: string;
    avgLabel: string;
    medianSub: (val: string) => string;
    highestLabel: string;
    lowestLabel: string;
    passRateLabel: string;
    passSub: (passed: number, graded: number, threshold: number) => string;
    distributionLabel: string;
    bucketBelow: string;
    bucketPassable: string;
    bucketAssezBien: string;
    bucketBienPlus: string;
    noGradesYet: string;
    emptyTitle: string;
    emptySub: string;
    scanBtn: string;
    createBlankBtn: string;
    loadFromExcelBtn: (sheetName: string, count: number) => string;
    openHistoryBtn: string;
    exportPdfBtn: string;
    exportingPdf: string;
    pdfError: string;
    chartHistogramTitle: string;
    chartSectorTitle: string;
    chartStudentsUnit: (count: number) => string;
    chartPassCenter: string;
  };
  injector: {
    title: string;
    subtitle: string;
    backToTable: string;
    goToCapture: string;
    step1Title: string;
    step1Info: (fileName: string, sheetName: string, cols: number) => string;
    step1Hint: string;
    changeExcel: string;
    dropExcelTitle: string;
    dropExcelSub: string;
    browseXlsx: string;
    sheetLabel: string;
    linesCount: (count: number) => string;
    headerRowLabel: string;
    startRowLabel: string;
    readyTitle: (fileName: string) => string;
    readySub: string;
    goCaptureBtn: string;
    step2Title: string;
    modeMatchTitle: string;
    modeSeqTitle: string;
    appendUnmatched: string;
    mappingTitle: string;
    notePrefix: string;
    dontPaste: string;
    formulaTag: string;
    colLetterPrefix: string;
    fieldFullName: string;
    fieldLastName: string;
    fieldFirstName: string;
    fieldMatricule: string;
    fieldNumero: string;
    fieldObs: string;
    ignoreOption: string;
    injecting: string;
    injectBtn: string;
    copiedClipboard: string;
    copyFallbackBtn: string;
    step3Title: string;
    matchSummary: (matched: number, total: number) => string;
    seqSummary: (startRow: number) => string;
    unmatchedCount: (count: number) => string;
    thStudentPhoto: string;
    thTargetRow: string;
    thIgnored: string;
    rowPrefix: (r: number) => string;
    successInjected: (count: number, outputName: string) => string;
    errFormatXlsx: string;
    errReadXlsx: string;
    errRereadRows: string;
    errInject: string;
    emptyColTag: string;
    onlyFillEmptyLabel: string;
    pasteOnlyGradesLabel: string;
    idColumnsSummary: string;
    thReferenceStudent: string;
    thScannedSource: string;
    noScanMatch: string;
    existingKept: string;
    referenceSummary: (rows: number, emptyCols: number) => string;
    multiSheetCount: (count: number) => string;
    savedSheetsList: (names: string) => string;
    saveSheetAndNext: string;
    sheetSavedNotice: (sheetName: string, count: number) => string;
    successMultiSheetInjected: (count: number, sheetsCount: number, outputName: string) => string;
    sheetFilledTag: string;
    obsBySheetTitle: string;
    obsBasisSheetLabel: (sheetName: string) => string;
    obsSheetAvgOption: (sheetName: string) => string;
    otherScannedColsGroup: string;
    obsBasisLabel: string;
    obsGlobalAvgOption: string;
    obsAutoCalcLabel: string;
  };
  guide: {
    title: string;
    subtitle: string;
    progressLabel: (current: number, total: number, completed: number) => string;
    prevBtn: string;
    nextBtn: string;
    markDoneBtn: string;
    doneLabel: string;
    resetTourBtn: string;
    hotspotsToggleOn: string;
    hotspotsToggleOff: string;
    hotspotHint: string;
    sandboxTitle: string;
    tipsTitle: string;
    faqTitle: string;
    steps: Array<{
      id: string;
      shortLabel: string;
      title: string;
      duration: string;
      summary: string;
      imageAlt: string;
      tips: string[];
      ctaLabel: string;
      actionTarget: 'injection' | 'capture' | 'tableau' | 'historique';
      hotspots: Array<{
        xPercent: number;
        yPercent: number;
        label: string;
        detail: string;
      }>;
    }>;
    simExcel: {
      singleSheet: string;
      multiSheet: string;
      sheetLabel: string;
      clickColHint: string;
      preservedNote: string;
      filledNote: string;
      colStudent: string;
      colFormula: string;
      colTarget: string;
    };
    simCapture: {
      scaleTitle: string;
      tiltBtn: string;
      cropBtn: string;
      croppedStatus: string;
      tiltedStatus: string;
    };
    simTable: {
      ocrFlagLabel: string;
      applySpellBtn: string;
      spellAppliedLabel: string;
      uncertainLabel: string;
      validateGradeBtn: string;
      validatedGradeLabel: string;
      avgPreview: string;
      passPreview: string;
    };
    simExport: {
      modeMatch: string;
      modeSeq: string;
      matchedStatus: string;
      seqStatus: string;
      sheetReadyBtn: string;
      sheetReadyDone: string;
      downloadReadyNote: string;
    };
    simChecklist: Array<{
      q: string;
      a: string;
    }>;
    ctaTitle: string;
    ctaSub: string;
    importExcelBtn: string;
    scanPhotoBtn: string;
  };
  history: {
    title: string;
    subtitle: string;
    countLabel: (count: number) => string;
    searchPh: string;
    sortNewest: string;
    sortOldest: string;
    sortClass: string;
    clearAllBtn: string;
    confirmClearBtn: string;
    cancelBtn: string;
    emptyTitle: string;
    emptySub: string;
    scanFirstBtn: string;
    noMatchTitle: string;
    retryBtn: string;
    loadErr: string;
    deleteErr: string;
    openBtn: string;
    excelBtn: string;
    deleteBtn: string;
    confirmDeleteBtn: string;
    studentsUnit: (count: number) => string;
    colsUnit: (count: number) => string;
    pagesUnit: (count: number) => string;
    avgLabel: string;
    savedPreviewLabel: string;
    activeLabel: string;
  };
  auth: {
    setupTitle: string;
    setupSub: string;
    setupSubmit: string;
    setupHint: string;
    loginTitle: string;
    loginSub: string;
    loginSubmit: string;
    usernameLabel: string;
    usernamePh: string;
    displayNameLabel: string;
    displayNamePh: string;
    passwordLabel: string;
    passwordSetupPh: string;
    passwordLoginPh: string;
    showPassword: string;
    hidePassword: string;
    loadingStatus: string;
    errRequired: string;
    errSetupMinLen: string;
    changePwdTitle: string;
    changePwdSub: string;
    currentPwdLabel: string;
    currentPwdPh: string;
    newPwdLabel: string;
    newPwdPh: (minLen: number) => string;
    confirmPwdLabel: string;
    confirmPwdPh: string;
    savePwdBtn: string;
    savingPwdBtn: string;
    closeBtn: string;
    pwdMismatchErr: string;
    pwdMinLenErr: (minLen: number) => string;
    pwdChangedSuccess: string;
    envAdminReadOnlyNote: string;
  };
  admin: {
    title: string;
    subtitle: string;
    statTotal: string;
    statActive: string;
    statDisabled: string;
    createTitle: string;
    createSub: string;
    displayNameLabel: string;
    displayNamePh: string;
    usernameLabel: string;
    usernamePh: string;
    passwordLabel: string;
    passwordPh: string;
    generatePwdBtn: string;
    activeOnCreateLabel: string;
    createBtn: string;
    creatingBtn: string;
    createdSuccess: (username: string) => string;
    usersTitle: string;
    searchPh: string;
    filterAll: string;
    filterActive: string;
    filterDisabled: string;
    emptyTitle: string;
    emptySub: string;
    noMatch: string;
    statusActive: string;
    statusDisabled: string;
    activateBtn: string;
    deactivateBtn: string;
    resetPwdBtn: string;
    resetPwdPh: string;
    savePwdBtn: string;
    pwdUpdatedMsg: (username: string) => string;
    deleteBtn: string;
    confirmDeleteBtn: string;
    cancelBtn: string;
    createdAtLabel: string;
    lastLoginLabel: string;
    neverLoggedIn: string;
    settingsTitle: string;
    settingsEnvManagedNote: string;
    settingsUsernameLabel: string;
    currentPwdLabel: string;
    newPwdLabel: string;
    updateAdminPwdBtn: string;
    adminPwdUpdated: string;
  };
  errors: {
    extractFailed: string;
    genericAnalyze: string;
    clipboardDenied: string;
  };
}

export const TRANSLATIONS: Record<Lang, Translations> = {
  en: {
    brand: 'SmartRelevéScan',
    pageTitle: 'SmartRelevéScan — Handwritten Grades to Excel',
    nav: {
      capture: 'Scan',
      table: 'Grades Table',
      excelReady: 'Excel (Ready)',
      excelEmpty: 'My Excel',
      history: 'History',
      admin: 'Settings',
      guide: 'Help',
      pasteInExcel: 'Paste in Excel',
      importPhoto: 'Scan Photo',
      logout: 'Logout',
      changePassword: 'Change Password',
      roleAdmin: 'Administrator',
      roleUser: 'User',
      themeToggleDark: 'Switch to Dark Mode',
      themeToggleLight: 'Switch to Light Mode',
    },
    mobileNav: {
      capture: 'Scan',
      table: 'Table',
      history: 'History',
      excel: 'Excel',
      admin: 'Admin',
      guide: 'Help',
    },
    footer: {
      copyright: (year) => `© ${year} SmartRelevéScan. All rights reserved.`,
      tagline: 'Intelligent digitization of handwritten grade sheets to Excel.',
      promoBtn: 'Presentation (FR / EN / AR)',
      promoModalTitle: 'Presentation Preview (FR / EN / AR)',
      promoDownloadBtn: 'Download Presentation Kit',
      promoCloseBtn: 'Close',
      promoExportTitle: 'Export presentation slides',
      promoExportPng: 'Export as PNG',
      promoExportPdf: 'Export as PDF',
      promoExportTxt: 'Export Notes as TXT',
      promoExportHtml: 'Export HTML Page',
      promoExportPrint: 'Print / Present',
      promoExporting: 'Generating presentation...',
      promoExportSuccess: 'Presentation exported successfully!',
    },
    capture: {
      kicker: 'AI OCR & Document Recognition',
      title: 'Scan Handwritten Grade Sheet',
      subtitle: 'Photograph or upload a handwritten grade sheet. SmartRelevéScan extracts student names and grades instantly.',
      excelSectionTitle: 'Excel Template (Optional)',
      optionalBeforeScan: 'Optional: Load Excel first to match exact student names and order.',
      excelDetectedInfo: (cols, rows) => `${cols} columns, ${rows} students detected in Excel`,
      excelMultiSheetInfo: (sheets, cols, rows) => `${sheets} sheets available (${cols} cols, ${rows} rows in active sheet)`,
      sheetSelectLabel: 'Active Sheet:',
      change: 'Change',
      importExcelBtn: 'Load Excel Template (.xlsx)',
      importExcelSub: 'Preload student roster and columns',
      choose: 'Choose File',
      scaleLabel: 'Grade Scale / Maximum:',
      customScaleAria: 'Custom maximum scale',
      appendLabel: 'Append scanned grades to existing rows',
      backToTable: 'Back to Grades Table',
      tabUpload: 'Upload Photo / File',
      tabCamera: 'Live Camera Capture',
      rotate90: 'Rotate 90°',
      autoCrop: 'Auto-Crop Document',
      autoCropping: 'Cropping document...',
      undoCrop: 'Reset Crop',
      cropApplied: 'Auto-crop applied successfully',
      cropNoEdges: 'No distinct document edges detected',
      enhanceScan: 'HD Clarity',
      enhancingScan: 'Enhancing...',
      enhanceApplied: 'Lighting, contrast & sharpness enhanced.',
      autoEnhanceOcr: 'HD scan boost (contrast & sharpness before reading)',
      changePhoto: 'Change Photo',
      previewAlt: 'Grade sheet document preview',
      analyzingTitle: 'Analyzing Grade Sheet with AI...',
      analyzingSub: 'Detecting columns, students, and handwriting numbers...',
      checkOrientation: 'Please ensure image is right-side up and well-lit',
      identifyBtn: 'Extract Grades with AI',
      identifyingBtn: 'Extracting data...',
      dropTitle: 'Drag & drop grade sheet photo here',
      dropSub: 'Supports JPEG, PNG, WEBP, HEIC up to 25MB',
      choosePhotoBtn: 'Browse Photos',
      retryCamera: 'Restart Camera',
      switchCamera: 'Switch Camera',
      capturePhotoBtn: 'Capture Photo',
      errNotImage: 'Please upload a valid image file (JPEG, PNG, WEBP).',
      errNotXlsx: 'Please upload a valid Excel spreadsheet file (.xlsx).',
      errReadExcel: 'Could not read Excel file. Please verify the format.',
      errRotate: 'Could not rotate image.',
      errCameraUnsupported: 'Camera capture is not supported on this browser or device.',
      errCameraDenied: 'Camera permission was denied. Please allow camera access in browser settings.',
    },
    inspector: {
      noSource: 'No document source loaded',
      importPhoto: 'Import Photo',
      originalDoc: 'Original Document',
      zoomOut: 'Zoom Out',
      zoomIn: 'Zoom In',
      rotate90: 'Rotate 90°',
      autoCrop: 'Auto-Crop Document',
      undoCrop: 'Reset Crop',
      cropApplied: 'Auto-crop applied',
      cropNoEdges: 'No document borders found',
      resetView: 'Reset View',
      addPage: 'Add Another Page',
    },
    spreadsheet: {
      unnamedClass: 'Class Roster',
      subjectDefault: 'Evaluation',
      scalePrefix: 'Scale /',
      sheetDefaultTitle: 'SmartRelevéScan - Grade Sheet',
      copied: 'Copied to clipboard!',
      copyBtn: 'Copy to Excel',
      pasteInMyExcel: 'Paste into Excel File',
      importExcelAndPaste: 'Inject into Excel File (.xlsx)',
      hideHeader: 'Hide Header',
      editHeader: 'Edit Header',
      metaClass: 'Class Name:',
      metaClassPh: 'e.g. 2AS Math 1',
      metaSubject: 'Subject:',
      metaSubjectPh: 'e.g. Mathematics',
      metaPeriod: 'Period:',
      metaPeriodPh: 'e.g. 1st Trimester',
      metaSchool: 'School Name:',
      metaSchoolPh: 'e.g. Lycée Emir Abdelkader',
      metaTeacher: 'Teacher:',
      metaTeacherPh: 'e.g. Prof. Benali',
      metaScale: 'Default Scale:',
      kpiStudents: 'Students',
      kpiAvg: 'Class Average',
      kpiMinMax: 'Min / Max',
      kpiPass: 'Pass Rate',
      uncertainAlert: (count) => `${count} grade(s) require verification (low confidence)`,
      showAll: 'Show All',
      filterUncertain: 'Show Uncertain Only',
      validateAll: 'Validate All',
      searchPh: 'Search student name...',
      sortOriginal: 'Original Order',
      sortName: 'Alphabetical',
      sortAvgDesc: 'Highest Average',
      addColumn: 'Add Column',
      addStudent: 'Add Student',
      selectedColumn: 'Selected Column',
      colScale: 'Column Maximum:',
      colCoef: 'Coefficient:',
      deleteCol: 'Delete Column',
      close: 'Close',
      thNum: 'N°',
      thLastName: 'Last Name',
      thFirstName: 'First Name',
      thAvg: 'Average',
      thRank: 'Rank',
      thObs: 'Observation / Mention',
      noMatch: 'No student matches your search.',
      lastNamePh: 'Last name...',
      firstNamePh: 'First name...',
      outOfRangeTitle: (max) => `Grade exceeds maximum scale (${max})`,
      uncertainTitle: 'Uncertain OCR extraction (click to verify)',
      deleteStudentTitle: 'Delete student',
      extractionNotes: 'Extracted Notes & Columns',
      newEvalPrefix: 'Evaluation',
      saveHistory: 'Save to History',
      savedHistory: 'Saved in History',
      savingHistory: 'Saving...',
      spellCheckBtn: 'AI Spell Check Names',
      spellSummaryBanner: (corrected, suggestions, unmatched) =>
        `Spell Check: ${corrected} corrected, ${suggestions} suggestions available, ${unmatched} unmatched names.`,
      applyAllSuggestions: 'Apply All Corrections',
      dismissSpellBanner: 'Dismiss',
      spellVerifiedTitle: 'Name verified by AI dictionary',
      spellCorrectedFrom: (orig) => `Corrected from "${orig}"`,
      revertOcrBtn: 'Revert to original OCR text',
      spellSuggestionPrefix: 'Suggestion: ',
      applySuggestionTitle: 'Click to apply suggestion',
      spellUnmatchedHint: 'Unmatched name in reference dictionary (custom name)',
      obsManageBtn: 'Manage Observations',
      obsModalTitle: 'Automatic Observations & Mentions',
      obsScaleSubtitle: 'Computed on scale /10 or normalized base 10',
      obsScaleHeader: 'Normalized Scale (/10)',
      obsAutoApplyTitle: 'Apply Mentions Automatically',
      obsAutoApplyDesc: 'Generate automated pedagogical observations for all students based on their average.',
      obsFillEmptyOnly: 'Fill empty observations only',
      obsOverwriteAll: 'Overwrite all observations',
      obsLangArabic: 'Arabic Mentions (ممتاز, جيد جدا...)',
      obsLangFrench: 'French / English Mentions (Excellent, Good...)',
      obsApplyBtn: (count) => `Apply Observations (${count} students)`,
      obsAppliedToast: (count) => `Successfully applied observations to ${count} students.`,
      obsClearBtn: 'Clear Observations',
      obsClearedToast: 'All observations cleared.',
      obsQuickPick: 'Quick Insert Observation',
      obsTierCount: (count, percent) => `${count} students (${percent}%)`,
    },
    dashboard: {
      title: 'Class Statistics Dashboard',
      summary: (total, graded, absent) => `${total} total students (${graded} graded, ${absent} absent)`,
      collapse: 'Collapse Dashboard',
      expand: 'Show Class Dashboard',
      avgLabel: 'Class Average',
      medianSub: (val) => `Median: ${val}`,
      highestLabel: 'Highest Grade',
      lowestLabel: 'Lowest Grade',
      passRateLabel: 'Success Rate (>= 10/20 or >= 5/10)',
      passSub: (passed, graded, threshold) => `${passed} of ${graded} students achieved >= ${threshold}`,
      distributionLabel: 'Grade Distribution Breakdown',
      bucketBelow: 'Below passing (< 50%)',
      bucketPassable: 'Passable (50%-60%)',
      bucketAssezBien: 'Fairly Good (60%-80%)',
      bucketBienPlus: 'Good / Excellent (>= 80%)',
      noGradesYet: 'No grades recorded yet.',
      emptyTitle: 'No grades to analyze',
      emptySub: 'Scan a grade sheet or enter student grades to view pedagogical statistics.',
      scanBtn: 'Scan Grade Sheet',
      createBlankBtn: 'Create New Table',
      loadFromExcelBtn: (sheetName, count) => `Load sheet "${sheetName}" (${count} students)`,
      openHistoryBtn: 'View History',
      exportPdfBtn: 'Export PDF Report',
      exportingPdf: 'Generating PDF Report...',
      pdfError: 'Could not generate PDF report. Please try again.',
      chartHistogramTitle: 'Grade Distribution Histogram',
      chartSectorTitle: 'Success vs Support Required',
      chartStudentsUnit: (count) => `${count} students`,
      chartPassCenter: 'Success',
    },
    injector: {
      title: 'Excel Template Injector & Matcher',
      subtitle: 'Match scanned student grades with your original Excel template and inject them automatically.',
      backToTable: 'Back to Grades Table',
      goToCapture: 'Scan Grade Sheet',
      step1Title: 'Step 1: Load Target Excel File',
      step1Info: (fileName, sheetName, cols) => `File loaded: "${fileName}" | Sheet: "${sheetName}" (${cols} columns detected)`,
      step1Hint: 'Upload your class grade template in .xlsx format.',
      changeExcel: 'Change Excel File',
      dropExcelTitle: 'Drag & drop Excel workbook here (.xlsx)',
      dropExcelSub: 'Your original school grade sheet or blank template',
      browseXlsx: 'Browse Excel File',
      sheetLabel: 'Select Worksheet:',
      linesCount: (count) => `${count} rows detected`,
      headerRowLabel: 'Header Row Index:',
      startRowLabel: 'First Student Row:',
      readyTitle: (fileName) => `Workbook ready: "${fileName}"`,
      readySub: 'Proceed to match students and inject scanned grades.',
      goCaptureBtn: 'Proceed to Scan Grades',
      step2Title: 'Step 2: Match Scanned Students with Excel Rows',
      modeMatchTitle: 'Smart Name Matching (Recommended)',
      modeSeqTitle: 'Sequential Row Insertion (Strict Order)',
      appendUnmatched: 'Append unmatched scanned students at bottom of table',
      mappingTitle: 'Excel Columns Mapping for Grades',
      notePrefix: 'Note: ',
      dontPaste: 'Do not paste / ignore',
      formulaTag: '(Excel Formula / Computed)',
      colLetterPrefix: 'Column ',
      fieldFullName: 'Full Name (Nom & Prénom)',
      fieldLastName: 'Last Name (Nom)',
      fieldFirstName: 'First Name (Prénom)',
      fieldMatricule: 'Registration ID / Matricule',
      fieldNumero: 'Order Number (N°)',
      fieldObs: 'Observation / Mention',
      ignoreOption: '-- Ignore Column --',
      injecting: 'Injecting into Excel...',
      injectBtn: 'Download Updated Excel File (.xlsx)',
      copiedClipboard: 'Copied injection data to clipboard',
      copyFallbackBtn: 'Copy to Clipboard',
      step3Title: 'Step 3: Verification & Injection Summary',
      matchSummary: (matched, total) => `Successfully matched ${matched} of ${total} scanned students.`,
      seqSummary: (startRow) => `Sequential insertion starting at Excel row ${startRow}.`,
      unmatchedCount: (count) => `${count} scanned students were not matched automatically.`,
      thStudentPhoto: 'Student & Scanned Photo',
      thTargetRow: 'Excel Row Target',
      thIgnored: 'Status',
      rowPrefix: (r) => `Row ${r}`,
      successInjected: (count, outputName) => `Successfully injected ${count} student grades into "${outputName}"!`,
      errFormatXlsx: 'Please upload a valid .xlsx Excel file.',
      errReadXlsx: 'Could not read Excel workbook.',
      errRereadRows: 'Could not parse Excel student rows.',
      errInject: 'Could not write Excel file.',
      emptyColTag: '(Empty Column)',
      onlyFillEmptyLabel: 'Fill empty cells only (do not overwrite existing grades)',
      pasteOnlyGradesLabel: 'Grades & observations only (keep student info & formatting intact)',
      idColumnsSummary: 'ID Column Mapping:',
      thReferenceStudent: 'Excel Student Record',
      thScannedSource: 'Scanned OCR Source',
      noScanMatch: 'No scan match (will keep existing row)',
      existingKept: 'Existing Excel row preserved',
      referenceSummary: (rows, emptyCols) => `${rows} student rows, ${emptyCols} grade columns available for injection`,
      multiSheetCount: (count) => `${count} worksheets in workbook`,
      savedSheetsList: (names) => `Configured sheets: ${names}`,
      saveSheetAndNext: 'Save Sheet Configuration & Next Sheet',
      sheetSavedNotice: (sheetName, count) => `Sheet "${sheetName}" saved (${count} student rows configured)`,
      successMultiSheetInjected: (count, sheetsCount, outputName) => `Successfully injected ${count} students across ${sheetsCount} sheets into "${outputName}"!`,
      sheetFilledTag: 'Configured',
      obsBySheetTitle: 'Observations by worksheet',
      obsBasisSheetLabel: (sheetName) => `Sheet "${sheetName}"`,
      obsSheetAvgOption: (sheetName) => `Average (${sheetName})`,
      otherScannedColsGroup: 'Other scanned columns',
      obsBasisLabel: 'Observations based on:',
      obsGlobalAvgOption: 'Overall average',
      obsAutoCalcLabel: 'Auto-calculate from selected grade',
    },
    guide: {
      title: 'SmartRelevéScan User Guide & Tutorial',
      subtitle: 'Learn how to scan handwritten grade sheets, verify OCR, and inject results into Excel in minutes.',
      progressLabel: (current, total, completed) => `Step ${current} of ${total} (${completed} completed)`,
      prevBtn: 'Previous Step',
      nextBtn: 'Next Step',
      markDoneBtn: 'Mark as Completed',
      doneLabel: 'Completed',
      resetTourBtn: 'Reset Guide',
      hotspotsToggleOn: 'Hide Interactive Hotspots',
      hotspotsToggleOff: 'Show Interactive Hotspots',
      hotspotHint: 'Click hotspots on the illustration for details',
      sandboxTitle: 'Interactive Simulation Sandbox',
      tipsTitle: 'Pro Tips for Best OCR Accuracy',
      faqTitle: 'Frequently Asked Questions',
      steps: [
        {
          id: 'excel',
          shortLabel: '01. Excel',
          title: '01. Import Your Reference Excel File',
          duration: '1 min',
          summary: 'Start by loading your usual .xlsx workbook. SmartRelevéScan automatically detects sheets, student rosters, and target empty columns without modifying your layout.',
          imageAlt: 'Computer displaying a structured Excel sheet next to student list',
          tips: [
            'Import single or multi-sheet workbooks directly from "Scan" or "My Excel".',
            'Student names in your Excel file act as reference for OCR spell-checking.',
            'All existing formulas (averages, ranks, conditional formatting) are preserved.',
          ],
          ctaLabel: 'Open My Excel',
          actionTarget: 'injection',
          hotspots: [
            { xPercent: 28, yPercent: 34, label: 'Detected Columns', detail: 'Identity columns (Name, Surname, ID) remain untouched.' },
            { xPercent: 48, yPercent: 32, label: 'Target Empty Column', detail: 'Empty columns are automatically suggested for your grades.' },
            { xPercent: 74, yPercent: 52, label: 'Reference Roster', detail: 'Used to verify exact student names during scanning.' }
          ]
        },
        {
          id: 'capture',
          shortLabel: '02. Scan',
          title: '02. Photograph, Auto-Crop and Choose Scale',
          duration: '1 min',
          summary: 'Photograph the handwritten grade sheet or upload an image. Select your grade scale (/10, /20, /40) and use auto-crop to straighten the document.',
          imageAlt: 'Smartphone framing a handwritten grade sheet on a well-lit desk',
          tips: [
            'Select /10, /20, or /40 scale directly (or a custom maximum value).',
            'Click "Auto-crop" to detect paper edges and straighten perspective.',
            'Check append mode to scan multiple pages into the same evaluation.',
          ],
          ctaLabel: 'Open Scanner',
          actionTarget: 'capture',
          hotspots: [
            { xPercent: 49, yPercent: 50, label: 'Capture Frame', detail: 'Keep paper flat under uniform lighting without harsh shadows.' },
            { xPercent: 60, yPercent: 50, label: 'Detected Edges', detail: 'Auto-crop removes desk borders and corrects skew angle.' },
            { xPercent: 39, yPercent: 48, label: 'Handwriting Recognition', detail: 'Recognizes handwritten student names and grades with high precision.' }
          ]
        },
        {
          id: 'table',
          shortLabel: '03. Table & Verify',
          title: '03. Verify Grades, AI Spell Check and Statistics',
          duration: '2 min',
          summary: 'The Table tab displays the original zoomable photo and editable spreadsheet side-by-side. Class statistics and charts update in real time.',
          imageAlt: 'Split screen showing scanned sheet on left and digital table with charts on right',
          tips: [
            'Use the "Uncertain" filter to quickly review any highlighted low-confidence digits.',
            'Click "AI Spell Check Names" to match names with official Algerian school rosters.',
            'Review instant class average, median, min/max, distribution histogram, and donut charts.',
          ],
          ctaLabel: 'View Table',
          actionTarget: 'tableau',
          hotspots: [
            { xPercent: 39, yPercent: 38, label: 'Image Inspector', detail: 'Zoom, rotate, and inspect original handwriting for any doubtful number.' },
            { xPercent: 61, yPercent: 35, label: 'Editable Spreadsheet', detail: 'Edit any name or grade in one click with instant average recalculation.' },
            { xPercent: 61, yPercent: 63, label: 'Statistics Dashboard', detail: 'Pedagogical KPI cards, distribution histograms, and PDF report export.' }
          ]
        },
        {
          id: 'export',
          shortLabel: '04. Export to Excel',
          title: '04. Match Students and Export to Excel',
          duration: '1 min',
          summary: 'Automatically match each scanned student to their row in your Excel file, then download the updated workbook with formulas preserved.',
          imageAlt: 'Multi-tab spreadsheets and tablet displaying matched student rows',
          tips: [
            'Choose "Smart Match" (by name/ID) or "Sequential Order" depending on your roster.',
            'Enable "Empty cells only" to avoid overwriting existing student grades.',
            'For multi-class workbooks, validate each sheet and export all classes at once.',
          ],
          ctaLabel: 'Go to Excel Injection',
          actionTarget: 'injection',
          hotspots: [
            { xPercent: 45, yPercent: 36, label: 'Multi-Sheet Workbook', detail: 'Configure each worksheet before generating final combined workbook.' },
            { xPercent: 63, yPercent: 62, label: 'Match Preview', detail: 'Verify matched students in green before exporting the updated .xlsx file.' }
          ]
        },
        {
          id: 'history',
          shortLabel: '05. History',
          title: '05. Local Evaluation History and Access Security',
          duration: '1 min',
          summary: 'Every scanned evaluation is saved locally so you can reopen, edit, or re-export it anytime. Access is secured with user accounts and vendor licenses.',
          imageAlt: 'Neatly organized archives and laptop displaying evaluation history',
          tips: [
            'Reopen past evaluations from "History" to modify grades or re-export to Excel.',
            'Log out at the end of your session when using shared school computers.',
            'Admin users can generate client licenses and manage device accounts.',
          ],
          ctaLabel: 'Open History',
          actionTarget: 'historique',
          hotspots: [
            { xPercent: 32, yPercent: 52, label: 'Secure Session', detail: 'Each user logs in with authorized credentials or device activation.' },
            { xPercent: 74, yPercent: 48, label: 'Local History', detail: 'Scanned records remain accessible instantly without re-scanning.' }
          ]
        }
      ],
      simExcel: {
        singleSheet: 'Class_2AS_Math.xlsx',
        multiSheet: 'Lycée_Grades_2026.xlsx',
        sheetLabel: 'Worksheet 2AS1',
        clickColHint: 'Click column header to map grade',
        preservedNote: 'Excel formulas and formatting preserved',
        filledNote: 'Grades successfully mapped to target cells',
        colStudent: 'Student Full Name',
        colFormula: 'Average Formula (=MOYENNE)',
        colTarget: 'Target Grade Column',
      },
      simCapture: {
        scaleTitle: 'Scale: /20',
        tiltBtn: 'Auto-Crop & Deskew',
        cropBtn: 'Crop Active Area',
        croppedStatus: 'Document perspective corrected',
        tiltedStatus: 'Original perspective',
      },
      simTable: {
        ocrFlagLabel: 'Confidence: 94%',
        applySpellBtn: 'Apply AI Name Correction',
        spellAppliedLabel: 'Names verified against official dictionary',
        uncertainLabel: 'Digit check needed',
        validateGradeBtn: 'Validate Grade',
        validatedGradeLabel: 'Grade confirmed',
        avgPreview: 'Class Average: 13.45 / 20',
        passPreview: 'Pass Rate: 84%',
      },
      simExport: {
        modeMatch: 'Smart Name Match',
        modeSeq: 'Sequential Insertion',
        matchedStatus: '32 of 32 students matched',
        seqStatus: 'Row index 8 to 39',
        sheetReadyBtn: 'Download Updated .xlsx',
        sheetReadyDone: 'Excel file updated successfully!',
        downloadReadyNote: 'Your school grade file is ready for submission.',
      },
      simChecklist: [
        {
          q: 'Does SmartRelevéScan work offline?',
          a: 'Yes! All OCR and data processing run securely in your browser without requiring constant internet access.'
        },
        {
          q: 'How do I scan grade sheets with different scales (/10, /20, /40)?',
          a: 'Simply select the maximum grade scale in the capture panel before scanning. SmartRelevéScan normalizes all grades automatically.'
        },
        {
          q: 'Are my school Excel formulas and formatting preserved during injection?',
          a: 'Absolutely. SmartRelevéScan injects values directly into target grade cells while preserving all formulas, headers, and school styling.'
        }
      ],
      ctaTitle: 'Ready to digitize your grade sheets?',
      ctaSub: 'Start scanning handwritten grades or load an Excel template in one click.',
      importExcelBtn: 'Load Excel Template',
      scanPhotoBtn: 'Scan Grade Sheet',
    },
    history: {
      title: 'Evaluation History & Archives',
      subtitle: 'Review, re-open, or export previously scanned grade sheets and class evaluations.',
      countLabel: (count) => `${count} saved evaluations`,
      searchPh: 'Search history by class, subject, or school...',
      sortNewest: 'Newest First',
      sortOldest: 'Oldest First',
      sortClass: 'Class Name',
      clearAllBtn: 'Clear All History',
      confirmClearBtn: 'Confirm Delete All',
      cancelBtn: 'Cancel',
      emptyTitle: 'No saved evaluations in history',
      emptySub: 'Scanned grade sheets and saved class tables will appear here automatically.',
      scanFirstBtn: 'Scan Your First Grade Sheet',
      noMatchTitle: 'No matching evaluations found',
      retryBtn: 'Clear Search',
      loadErr: 'Could not load evaluation from history.',
      deleteErr: 'Could not delete evaluation.',
      openBtn: 'Open Table',
      excelBtn: 'Inject Excel',
      deleteBtn: 'Delete',
      confirmDeleteBtn: 'Confirm',
      studentsUnit: (count) => `${count} students`,
      colsUnit: (count) => `${count} columns`,
      pagesUnit: (count) => `${count} pages`,
      avgLabel: 'Average:',
      savedPreviewLabel: 'Saved on:',
      activeLabel: 'Active Session',
    },
    auth: {
      setupTitle: 'Set Up Administrator Account',
      setupSub: 'Create your master admin password to secure vendor licensing and device access control.',
      setupSubmit: 'Create Admin Password',
      setupHint: 'Keep this password secure. It is required to access vendor settings and generate device licenses.',
      loginTitle: 'SmartRelevéScan Login',
      loginSub: 'Enter your password to access your secure evaluation workspace.',
      loginSubmit: 'Login',
      usernameLabel: 'Username / Vendor ID',
      usernamePh: 'admin',
      displayNameLabel: 'Full Name / Institution',
      displayNamePh: 'e.g. Direction de l’Éducation',
      passwordLabel: 'Password',
      passwordSetupPh: 'At least 6 characters',
      passwordLoginPh: 'Enter your password',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      loadingStatus: 'Verifying session...',
      errRequired: 'This field is required.',
      errSetupMinLen: 'Password must be at least 6 characters long.',
      changePwdTitle: 'Change Password',
      changePwdSub: 'Update your account security credentials.',
      currentPwdLabel: 'Current Password',
      currentPwdPh: 'Enter current password',
      newPwdLabel: 'New Password',
      newPwdPh: (minLen) => `At least ${minLen} characters`,
      confirmPwdLabel: 'Confirm New Password',
      confirmPwdPh: 'Re-enter new password',
      savePwdBtn: 'Save New Password',
      savingPwdBtn: 'Updating...',
      closeBtn: 'Close',
      pwdMismatchErr: 'New passwords do not match.',
      pwdMinLenErr: (minLen) => `New password must be at least ${minLen} characters long.`,
      pwdChangedSuccess: 'Password changed successfully.',
      envAdminReadOnlyNote: 'Master administrator password is managed via server environment secrets.',
    },
    admin: {
      title: 'Vendor License & Device Management',
      subtitle: 'Activate client devices, generate permanent licenses from client device IDs, and manage accounts.',
      statTotal: 'Total Client Accounts',
      statActive: 'Active Licenses',
      statDisabled: 'Disabled / Pending',
      createTitle: 'Generate & Activate Client Device License',
      createSub: 'Paste client device ID to generate activation key or create pre-authorized user.',
      displayNameLabel: 'Client Institution / Name',
      displayNamePh: 'e.g. Lycée Emir Abdelkader - Oran',
      usernameLabel: 'Client Device ID / Username',
      usernamePh: 'Paste client device ID here...',
      passwordLabel: 'License Activation Key / Password',
      passwordPh: 'Auto-generated or custom key',
      generatePwdBtn: 'Generate Key',
      activeOnCreateLabel: 'Activate application immediately for client',
      createBtn: 'Generate License & Activate',
      creatingBtn: 'Generating...',
      createdSuccess: (username) => `Successfully generated and activated license for "${username}".`,
      usersTitle: 'Registered Client Devices & Users',
      searchPh: 'Search client devices or names...',
      filterAll: 'All Clients',
      filterActive: 'Active',
      filterDisabled: 'Inactive / Pending',
      emptyTitle: 'No registered client devices yet',
      emptySub: 'Client device orders and license requests will appear here when submitted.',
      noMatch: 'No client matches your search.',
      statusActive: 'Active License',
      statusDisabled: 'Inactive / Pending',
      activateBtn: 'Activate',
      deactivateBtn: 'Deactivate',
      resetPwdBtn: 'New Key',
      resetPwdPh: 'New license key...',
      savePwdBtn: 'Save',
      pwdUpdatedMsg: (username) => `Updated license key for "${username}".`,
      deleteBtn: 'Delete',
      confirmDeleteBtn: 'Confirm',
      cancelBtn: 'Cancel',
      createdAtLabel: 'Registration Date',
      lastLoginLabel: 'Last Active',
      neverLoggedIn: 'Never active',
      settingsTitle: 'Vendor Security Settings',
      settingsEnvManagedNote: 'Master vendor access is secured via authentication.',
      settingsUsernameLabel: 'Vendor ID',
      currentPwdLabel: 'Current Master Password',
      newPwdLabel: 'New Master Password (8+ chars)',
      updateAdminPwdBtn: 'Update Master Password',
      adminPwdUpdated: 'Master password updated successfully.',
    },
    errors: {
      extractFailed: 'OCR extraction failed.',
      genericAnalyze: 'An error occurred during analysis.',
      clipboardDenied: 'Clipboard access denied.',
    },
  },
  fr: {
    brand: 'SmartRelevéScan',
    pageTitle: 'SmartRelevéScan — Notes manuscrites vers Excel',
    nav: {
      capture: 'Scanner',
      table: 'Tableau',
      excelReady: 'Excel (Prêt)',
      excelEmpty: 'Mon Excel',
      history: 'Historique',
      admin: 'Paramètres',
      guide: 'Aide',
      pasteInExcel: 'Coller dans Excel',
      importPhoto: 'Scanner',
      logout: 'Déconnexion',
      changePassword: 'Modifier mon mot de passe',
      roleAdmin: 'Administrateur',
      roleUser: 'Utilisateur',
      themeToggleDark: 'Activer le mode sombre',
      themeToggleLight: 'Activer le mode clair',
    },
    mobileNav: {
      capture: 'Scanner',
      table: 'Tableau',
      history: 'Historique',
      excel: 'Excel',
      admin: 'Admin',
      guide: 'Aide',
    },
    footer: {
      copyright: (year) => `© ${year} SmartRelevéScan. Tous droits réservés.`,
      tagline: 'Numérisation intelligente de relevés de notes manuscrits vers Excel.',
      promoBtn: 'Publicité (FR / EN / AR)',
      promoModalTitle: 'Aperçu de la publicité (FR / EN / AR)',
      promoDownloadBtn: 'Télécharger',
      promoCloseBtn: 'Fermer',
      promoExportTitle: 'Télécharger sous',
      promoExportPng: 'Image PNG (.png)',
      promoExportPdf: 'Document PDF (.pdf)',
      promoExportTxt: 'Texte (.txt)',
      promoExportHtml: 'Page Web (.html)',
      promoExportPrint: 'Imprimer / PDF système',
      promoExporting: 'Génération en cours...',
      promoExportSuccess: 'Téléchargement lancé avec succès !',
    },
    capture: {
      kicker: 'OCR Notes → Excel',
      title: 'Scanner et coller dans Excel',
      subtitle: 'Importez votre fichier .xlsx puis photographiez la feuille de notes.',
      excelSectionTitle: '1. Excel de référence (.xlsx)',
      optionalBeforeScan: 'Optionnel',
      excelDetectedInfo: (cols, rows) => `${cols} col. · ${rows} élèves`,
      excelMultiSheetInfo: (sheets, cols, rows) =>
        `${sheets} feuilles · ${cols} col. · ${rows} élèves`,
      sheetSelectLabel: 'Feuille cible',
      change: 'Changer',
      importExcelBtn: 'Importer votre .xlsx',
      importExcelSub: 'Colonnes vides et liste détectées',
      choose: 'Importer',
      scaleLabel: '2. Barème',
      customScaleAria: 'Barème',
      appendLabel: 'Ajouter à la liste existante (page suivante)',
      backToTable: 'Retour au tableau',
      tabUpload: 'Photo',
      tabCamera: 'Caméra',
      rotate90: 'Pivoter',
      autoCrop: 'Recadrage auto',
      autoCropping: 'Recadrage…',
      undoCrop: 'Rétablir',
      cropApplied: 'Feuille détectée et redressée.',
      cropNoEdges: 'Image déjà droite ou bords peu contrastés.',
      enhanceScan: 'Netteté HD',
      enhancingScan: 'Optimisation…',
      enhanceApplied: 'Lumière, contraste et netteté optimisés.',
      autoEnhanceOcr: 'Mode Scan HD auto (contraste et netteté avant lecture)',
      changePhoto: 'Effacer',
      previewAlt: 'Aperçu du relevé',
      analyzingTitle: 'Analyse en cours…',
      analyzingSub: 'Lecture des élèves et des notes.',
      checkOrientation: 'Feuille bien orientée ?',
      identifyBtn: 'Extraire les notes',
      identifyingBtn: 'Analyse…',
      dropTitle: 'Déposer une photo ici',
      dropSub: 'JPG, PNG, WEBP ou Ctrl+V',
      choosePhotoBtn: 'Choisir un fichier',
      retryCamera: 'Réessayer',
      switchCamera: 'Caméra',
      capturePhotoBtn: 'Capturer',
      errNotImage: 'Fichier image invalide (JPG, PNG, WEBP).',
      errNotXlsx: 'Format .xlsx requis.',
      errReadExcel: 'Lecture du fichier Excel impossible.',
      errRotate: 'Rotation impossible.',
      errCameraUnsupported: 'Caméra indisponible. Importez une photo.',
      errCameraDenied: 'Accès caméra refusé. Importez une photo.',
    },
    inspector: {
      noSource: 'Aucune photo',
      importPhoto: 'Importer',
      originalDoc: 'Original',
      zoomOut: 'Zoom -',
      zoomIn: 'Zoom +',
      rotate90: 'Pivoter 90°',
      autoCrop: 'Recadrage auto',
      undoCrop: 'Rétablir l’originale',
      cropApplied: 'Feuille recadrée et redressée.',
      cropNoEdges: 'Bords déjà cadrés.',
      resetView: 'Réinitialiser',
      addPage: 'Page',
    },
    spreadsheet: {
      unnamedClass: 'Classe',
      subjectDefault: 'Matière',
      scalePrefix: 'Barème',
      sheetDefaultTitle: 'Notes extraites',
      copied: 'Copié',
      copyBtn: 'Copier',
      pasteInMyExcel: 'Coller dans Excel',
      importExcelAndPaste: 'Importer Excel',
      hideHeader: 'Masquer détails',
      editHeader: 'Détails',
      metaClass: 'Classe',
      metaClassPh: '3ème A',
      metaSubject: 'Matière',
      metaSubjectPh: 'Maths',
      metaPeriod: 'Période',
      metaPeriodPh: 'T1',
      metaSchool: 'Établissement',
      metaSchoolPh: 'École',
      metaTeacher: 'Professeur',
      metaTeacherPh: 'Nom',
      metaScale: 'Barème',
      kpiStudents: 'Élèves',
      kpiAvg: 'Moyenne',
      kpiMinMax: 'Min – Max',
      kpiPass: 'Réussite',
      uncertainAlert: (count) => `${count} note(s) à vérifier.`,
      showAll: 'Tout',
      filterUncertain: 'À vérifier',
      validateAll: 'Valider',
      searchPh: 'Rechercher…',
      sortOriginal: 'Ordre feuille',
      sortName: 'Nom (A–Z)',
      sortAvgDesc: 'Moyenne (↓)',
      addColumn: 'Colonne',
      addStudent: 'Élève',
      selectedColumn: 'Colonne :',
      colScale: 'Sur :',
      colCoef: 'Coef :',
      deleteCol: 'Supprimer',
      close: 'OK',
      thNum: 'N°',
      thLastName: 'Nom',
      thFirstName: 'Prénom',
      thAvg: 'Moy.',
      thRank: 'Rang',
      thObs: 'Obs.',
      noMatch: 'Aucun résultat.',
      lastNamePh: 'Nom',
      firstNamePh: 'Prénom',
      outOfRangeTitle: (max) => `Supérieur à /${max}`,
      uncertainTitle: 'À vérifier',
      deleteStudentTitle: 'Supprimer',
      extractionNotes: 'Note OCR : ',
      newEvalPrefix: 'Note',
      saveHistory: 'Enregistrer',
      savedHistory: 'Enregistré',
      savingHistory: 'Sauvegarde…',
      spellCheckBtn: 'Vérifier noms',
      spellSummaryBanner: (corrected, suggestions, unmatched) => {
        const parts: string[] = [];
        if (corrected > 0) parts.push(`${corrected} orthographe${corrected > 1 ? 's' : ''} corrigée${corrected > 1 ? 's' : ''}`);
        if (suggestions > 0) parts.push(`${suggestions} suggestion${suggestions > 1 ? 's' : ''}`);
        if (unmatched > 0) parts.push(`${unmatched} non trouvé${unmatched > 1 ? 's' : ''} dans l’Excel`);
        return parts.join(' · ');
      },
      applyAllSuggestions: 'Appliquer tout',
      dismissSpellBanner: 'OK',
      spellVerifiedTitle: 'Orthographe vérifiée (Excel)',
      spellCorrectedFrom: (orig) => `OCR : ${orig}`,
      revertOcrBtn: 'Rétablir',
      spellSuggestionPrefix: '→',
      applySuggestionTitle: 'Appliquer l’orthographe de l’Excel',
      spellUnmatchedHint: 'Absent de l’Excel',
      obsManageBtn: 'Gérer les appréciations',
      obsModalTitle: 'Gestion des appréciations & observations',
      obsScaleSubtitle: 'Grille d’appréciations sur 10 (adaptée automatiquement au barème de la classe).',
      obsScaleHeader: 'Barème officiel des appréciations',
      obsAutoApplyTitle: 'Attribution automatique',
      obsAutoApplyDesc: 'Remplir automatiquement les observations des élèves selon leur moyenne générale calculée.',
      obsFillEmptyOnly: 'Remplir uniquement les cases vides (recommandé)',
      obsOverwriteAll: 'Remplacer toutes les observations existantes',
      obsLangArabic: 'Appréciations en Arabe (ممتاز، جيد جدا...)',
      obsLangFrench: 'Appréciations en Français (Excellent, Très bien...)',
      obsApplyBtn: (count) => `Appliquer à ${count} élève(s)`,
      obsAppliedToast: (count) => `Observations appliquées pour ${count} élève(s) !`,
      obsClearBtn: 'Effacer les observations',
      obsClearedToast: 'Toutes les observations ont été effacées.',
      obsQuickPick: 'Appréciation rapide :',
      obsTierCount: (count, percent) => `${count} élève(s) (${percent}%)`,
    },
    dashboard: {
      title: 'Statistiques de la classe',
      summary: (total, graded, absent) =>
        `${total} élève${total > 1 ? 's' : ''} · ${graded} noté${graded > 1 ? 's' : ''}${
          absent > 0 ? ` · ${absent} absent${absent > 1 ? 's' : ''}` : ''
        }`,
      collapse: 'Masquer',
      expand: 'Afficher',
      avgLabel: 'Moyenne',
      medianSub: (val) => `Médiane : ${val}`,
      highestLabel: 'Note la plus haute',
      lowestLabel: 'Note la plus basse',
      passRateLabel: 'Réussite',
      passSub: (passed, graded, threshold) => `${passed}/${graded} (≥ ${threshold})`,
      distributionLabel: 'Répartition',
      bucketBelow: '< 50%',
      bucketPassable: '50–59%',
      bucketAssezBien: '60–69%',
      bucketBienPlus: '≥ 70%',
      noGradesYet: 'Aucune note numérique détectée.',
      emptyTitle: 'Aucun relevé chargé dans le tableau',
      emptySub: 'Scannez une feuille de notes, créez un tableau vierge ou ouvrez un relevé depuis votre historique.',
      scanBtn: 'Scanner une feuille',
      createBlankBtn: 'Nouveau tableau vierge',
      loadFromExcelBtn: (sheetName, count) => `Préremplir depuis « ${sheetName} » (${count} élèves)`,
      openHistoryBtn: 'Ouvrir l’historique',
      exportPdfBtn: 'Exporter PDF',
      exportingPdf: 'Génération…',
      pdfError: 'Impossible de générer le PDF pour le moment.',
      chartHistogramTitle: 'Histogramme des notes',
      chartSectorTitle: 'Répartition en secteur',
      chartStudentsUnit: (count) => `${count} élève${count > 1 ? 's' : ''}`,
      chartPassCenter: 'Réussite',
    },
    injector: {
      title: 'Injection dans votre Excel',
      subtitle: 'Placez les notes dans les colonnes vides sans modifier votre mise en forme.',
      backToTable: 'Tableau',
      goToCapture: 'Scanner',
      step1Title: '1. Fichier de référence (.xlsx)',
      step1Info: (fileName, sheetName, cols) => `${fileName} · ${sheetName} · ${cols} col.`,
      step1Hint: 'Importez votre fichier .xlsx cible.',
      changeExcel: 'Changer',
      dropExcelTitle: 'Déposer votre fichier .xlsx',
      dropExcelSub: 'Styles, listes et formules conservés.',
      browseXlsx: 'Parcourir (.xlsx)',
      sheetLabel: 'Feuille',
      linesCount: (count) => `${count} lignes`,
      headerRowLabel: 'Ligne en-têtes',
      startRowLabel: '1re ligne élèves',
      readyTitle: (fileName) => `${fileName} prêt`,
      readySub: 'Scannez maintenant votre feuille manuscrite.',
      goCaptureBtn: 'Scanner une photo',
      step2Title: '2. Colonnes cibles',
      modeMatchTitle: 'Associer élèves',
      modeSeqTitle: 'À la suite',
      appendUnmatched: 'Ajouter les non-trouvés en bas',
      mappingTitle: 'Colonnes de notes',
      notePrefix: 'Note',
      dontPaste: '— Ignorer —',
      formulaTag: '(Formule)',
      colLetterPrefix: 'Col',
      fieldFullName: 'Nom complet',
      fieldLastName: 'Nom',
      fieldFirstName: 'Prénom',
      fieldMatricule: 'Matricule',
      fieldNumero: 'N°',
      fieldObs: 'Observation',
      ignoreOption: '— Ignorer —',
      injecting: 'Export…',
      injectBtn: 'Télécharger Excel (.xlsx)',
      copiedClipboard: 'Copié',
      copyFallbackBtn: 'Copier pour Excel',
      step3Title: '3. Aperçu',
      matchSummary: (matched, total) => `${matched}/${total} associés`,
      seqSummary: (startRow) => `À partir de la ligne ${startRow}`,
      unmatchedCount: (count) => `${count} non associé(s)`,
      thStudentPhoto: 'Élève scanné',
      thTargetRow: 'Ligne cible',
      thIgnored: 'Ignoré',
      rowPrefix: (r) => `L${r}`,
      successInjected: (count, outputName) => `${count} ligne(s) exportée(s) dans ${outputName}.`,
      errFormatXlsx: 'Format .xlsx requis.',
      errReadXlsx: 'Fichier Excel illisible.',
      errRereadRows: 'Relecture impossible.',
      errInject: 'Erreur lors de l’export.',
      emptyColTag: '(Vide)',
      onlyFillEmptyLabel: 'Cellules vides uniquement',
      pasteOnlyGradesLabel: 'Notes et observations uniquement (conserver noms et mise en forme)',
      idColumnsSummary: 'Colonnes d’identification',
      thReferenceStudent: 'Élève (Excel)',
      thScannedSource: 'Scan associé',
      noScanMatch: '— Aucun —',
      existingKept: 'Conservé',
      referenceSummary: (rows, emptyCols) => `${rows} élèves · ${emptyCols} col. vide(s)`,
      multiSheetCount: (count) => `${count} feuilles dans ce classeur`,
      savedSheetsList: (names) => `Feuilles prêtes dans le classeur : ${names}`,
      saveSheetAndNext: 'Valider cette feuille et scanner une autre',
      sheetSavedNotice: (sheetName, count) =>
        `Feuille « ${sheetName} » mémorisée (${count} ligne(s)). Scannez la feuille suivante puis téléchargez le classeur complet.`,
      successMultiSheetInjected: (count, sheetsCount, outputName) =>
        `${count} ligne(s) exportée(s) sur ${sheetsCount} feuille(s) dans ${outputName}.`,
      sheetFilledTag: 'Remplie',
      obsBySheetTitle: 'Observations par classeur',
      obsBasisSheetLabel: (sheetName) => `Classeur « ${sheetName} »`,
      obsSheetAvgOption: (sheetName) => `Moyenne (${sheetName})`,
      otherScannedColsGroup: 'Autres notes scannées',
      obsBasisLabel: 'Observations basées sur :',
      obsGlobalAvgOption: 'Moyenne générale',
      obsAutoCalcLabel: 'Auto-calculer selon la note choisie',
    },
    guide: {
      title: 'Guide interactif d’utilisation',
      subtitle: 'Suivez les étapes illustrées et testez chaque outil directement ci-dessous.',
      progressLabel: (current, total, completed) =>
        `Étape ${current} sur ${total} · ${completed}/${total} terminée${completed > 1 ? 's' : ''}`,
      prevBtn: 'Précédent',
      nextBtn: 'Suivant',
      markDoneBtn: 'Marquer comme compris',
      doneLabel: 'Étape validée',
      resetTourBtn: 'Réinitialiser',
      hotspotsToggleOn: 'Masquer les repères',
      hotspotsToggleOff: 'Afficher les repères',
      hotspotHint: 'Cliquez sur un numéro sur l’image pour voir le détail.',
      sandboxTitle: 'Démonstration interactive',
      tipsTitle: 'Points clés à retenir',
      faqTitle: 'Questions fréquentes & conseils',
      steps: [
        {
          id: 'excel',
          shortLabel: '01. Excel',
          title: '01. Importer votre fichier Excel de référence',
          duration: '1 min',
          summary:
            'Commencez par charger votre fichier .xlsx habituel. L’application détecte automatiquement vos feuilles, la liste des élèves et les colonnes vides destinées aux notes, sans toucher à votre mise en forme.',
          imageAlt: 'Ordinateur affichant un classeur Excel structuré à côté d’une liste d’élèves',
          tips: [
            'Importez un classeur simple ou multi-feuilles (ex. 3ème A, 3ème B) depuis « Scanner » ou « Mon Excel ».',
            'L’orthographe des noms présents dans votre Excel sert de référence pour corriger les erreurs de lecture.',
            'Aucune formule existante (moyennes, rangs, mises en forme) n’est supprimée lors de l’export.',
          ],
          ctaLabel: 'Ouvrir Mon Excel',
          actionTarget: 'injection',
          hotspots: [
            {
              xPercent: 28,
              yPercent: 34,
              label: 'Colonnes détectées',
              detail: 'Les colonnes d’identité (Nom, Prénom, Matricule) restent intactes.',
            },
            {
              xPercent: 48,
              yPercent: 32,
              label: 'Colonne vide cible',
              detail: 'Les colonnes vides sont proposées automatiquement pour recevoir vos notes.',
            },
            {
              xPercent: 74,
              yPercent: 52,
              label: 'Liste de référence',
              detail: 'Sert à vérifier l’orthographe exacte des élèves lors du scan.',
            },
          ],
        },
        {
          id: 'capture',
          shortLabel: '02. Scanner',
          title: '02. Photographier, recadrer et choisir le barème',
          duration: '1 min',
          summary:
            'Prenez la feuille manuscrite en photo ou importez une image. Avant de lancer l’analyse, sélectionnez votre barème (/10, /20 ou /40) et utilisez le recadrage automatique pour redresser la feuille.',
          imageAlt: 'Smartphone cadrant une feuille de notes manuscrites sur un bureau éclairé',
          tips: [
            'Choisissez directement le barème /10, /20 ou /40 (ou une valeur personnalisée).',
            'Cliquez sur « Recadrage auto » pour détecter les bords du papier et redresser la perspective.',
            'Pour les feuilles recto-verso ou plusieurs pages, cochez l’ajout à la suite du relevé actuel.',
          ],
          ctaLabel: 'Ouvrir le Scanner',
          actionTarget: 'capture',
          hotspots: [
            {
              xPercent: 49,
              yPercent: 50,
              label: 'Cadre de capture',
              detail: 'Placez la feuille bien à plat sous une lumière uniforme sans ombre portée.',
            },
            {
              xPercent: 60,
              yPercent: 50,
              label: 'Bords détectés',
              detail: 'Le bouton Recadrage auto supprime le bureau autour et redresse l’angle.',
            },
            {
              xPercent: 39,
              yPercent: 48,
              label: 'Écriture FR & AR',
              detail: 'Reconnaissance des noms et notes manuscrites en français comme en arabe.',
            },
          ],
        },
        {
          id: 'table',
          shortLabel: '03. Tableau',
          title: '03. Vérifier les notes, l’orthographe et les statistiques',
          duration: '2 min',
          summary:
            'L’onglet Tableau affiche côte à côte la photo originale (zoomable) et le tableau modifiable. Les statistiques de la classe (moyenne, min, max, taux de réussite) se mettent à jour en temps réel.',
          imageAlt: 'Écran partagé montrant la feuille scannée à gauche et le tableau numérique avec graphique à droite',
          tips: [
            'Utilisez le filtre « À vérifier » pour corriger uniquement les chiffres incertains surlignés.',
            'Cliquez sur « Vérifier noms » pour appliquer les corrections orthographiques suggérées depuis votre Excel.',
            'Consultez immédiatement la moyenne, la médiane, la note max/min et la répartition de la classe.',
          ],
          ctaLabel: 'Voir le Tableau',
          actionTarget: 'tableau',
          hotspots: [
            {
              xPercent: 39,
              yPercent: 38,
              label: 'Inspecteur d’image',
              detail: 'Zoomez, pivotez ou recadrez l’original pour relire un chiffre manuscrit.',
            },
            {
              xPercent: 61,
              yPercent: 35,
              label: 'Tableau éditable',
              detail: 'Corrigez n’importe quel nom ou note en un clic avec calcul instantané.',
            },
            {
              xPercent: 61,
              yPercent: 63,
              label: 'Tableau de bord',
              detail: 'Statistiques automatiques et barème ajustables par colonne.',
            },
          ],
        },
        {
          id: 'export',
          shortLabel: '04. Export Excel',
          title: '04. Associer les élèves et exporter vers Excel',
          duration: '1 min',
          summary:
            'Associez automatiquement chaque élève scanné à sa ligne dans votre fichier Excel, puis téléchargez le classeur complété. En mode multi-feuilles, validez chaque classe avant de tout exporter d’un coup.',
          imageAlt: 'Classeurs à onglets multiples et tablette affichant des lignes d’élèves validées en vert',
          tips: [
            'Choisissez « Associer élèves » (par nom/matricule) ou « À la suite » selon votre feuille.',
            'Activez « Cellules vides uniquement » pour ne jamais écraser d’anciennes notes déjà saisies.',
            'Pour plusieurs classes, cliquez sur « Valider cette feuille et scanner une autre » puis exportez le tout.',
          ],
          ctaLabel: 'Aller à l’export Excel',
          actionTarget: 'injection',
          hotspots: [
            {
              xPercent: 45,
              yPercent: 36,
              label: 'Multi-classeurs',
              detail: 'Mémorisez chaque feuille remplie avant le téléchargement final.',
            },
            {
              xPercent: 63,
              yPercent: 62,
              label: 'Aperçu de correspondance',
              detail: 'Contrôlez en vert chaque élève associé avant d’exporter le fichier .xlsx.',
            },
          ],
        },
        {
          id: 'history',
          shortLabel: '05. Historique',
          title: '05. Historique local et protection des accès',
          duration: '1 min',
          summary:
            'Chaque relevé analysé est enregistré automatiquement dans votre historique local pour être rouvert plus tard. L’accès à l’application est protégé par compte utilisateur et géré par l’administrateur.',
          imageAlt: 'Classeurs d’archives bien rangés et ordinateur portable affichant le suivi des relevés',
          tips: [
            'Rouvrir un ancien relevé depuis « Historique » permet de le modifier ou de le ré-exporter vers Excel.',
            'Déconnectez-vous en fin de session depuis le bouton en haut à droite sur un poste partagé.',
            'Seul le compte administrateur voit l’onglet Administration pour créer, activer ou désactiver des comptes.',
          ],
          ctaLabel: 'Ouvrir l’Historique',
          actionTarget: 'historique',
          hotspots: [
            {
              xPercent: 32,
              yPercent: 52,
              label: 'Session sécurisée',
              detail: 'Chaque utilisateur se connecte avec son identifiant attribué par l’administrateur.',
            },
            {
              xPercent: 74,
              yPercent: 48,
              label: 'Sauvegarde locale',
              detail: 'Vos relevés scannés restent consultables rapidement sans rescanner la feuille.',
            },
          ],
        },
      ],
      simExcel: {
        singleSheet: '1 feuille',
        multiSheet: 'Multi-feuilles (2 classes)',
        sheetLabel: 'Feuille active :',
        clickColHint: 'Cliquez sur une colonne ci-dessous pour voir son rôle :',
        preservedNote: 'Colonne conservée à l’identique (aucune modification).',
        filledNote: 'Colonne cible sélectionnée pour recevoir les notes scannées.',
        colStudent: 'Nom & Prénom (Référence)',
        colFormula: 'Moyenne (Formule)',
        colTarget: 'Devoir 1 (Vide)',
      },
      simCapture: {
        scaleTitle: 'Tester le choix du barème :',
        tiltBtn: 'Simuler photo inclinée',
        cropBtn: 'Appliquer recadrage auto',
        croppedStatus: 'Feuille détectée, bords alignés et redressés.',
        tiltedStatus: 'Feuille inclinée sur le bureau · cliquez sur Recadrage auto.',
      },
      simTable: {
        ocrFlagLabel: 'Suggestion orthographe Excel :',
        applySpellBtn: 'Corriger en « BENALI Karim »',
        spellAppliedLabel: 'Orthographe vérifiée · BENALI Karim',
        uncertainLabel: 'Note manuscrite à vérifier :',
        validateGradeBtn: 'Valider 8,5 / 10',
        validatedGradeLabel: 'Note validée · 8,5 / 10',
        avgPreview: 'Moyenne aperçu :',
        passPreview: 'Réussite :',
      },
      simExport: {
        modeMatch: 'Associer élèves',
        modeSeq: 'À la suite',
        matchedStatus: '3/3 élèves associés automatiquement par nom',
        seqStatus: 'Notes placées ligne par ligne à partir de la ligne 2',
        sheetReadyBtn: 'Valider cette feuille (3ème A)',
        sheetReadyDone: 'Feuille 3ème A prête dans le classeur',
        downloadReadyNote: 'Toutes les formules et bordures Excel d’origine restent intactes.',
      },
      simChecklist: [
        {
          q: 'Comment obtenir une lecture optimale des chiffres manuscrits ?',
          a: 'Posez la feuille bien à plat sur une surface contrastée, évitez les ombres portées du téléphone et utilisez « Recadrage auto » avant l’analyse.',
        },
        {
          q: 'Que faire si mon fichier Excel contient plusieurs classes ?',
          a: 'Importez le classeur complet : sélectionnez la première classe, scannez sa feuille, cliquez sur « Valider cette feuille et scanner une autre », puis téléchargez le fichier final une fois toutes les feuilles remplies.',
        },
        {
          q: 'Un utilisateur ne parvient plus à se connecter ?',
          a: 'L’administrateur peut vérifier dans l’onglet Administration si son compte est activé ou lui définir un nouveau mot de passe en un clic.',
        },
      ],
      ctaTitle: 'Prêt à traiter votre premier relevé ?',
      ctaSub: 'Importez votre fichier Excel ou passez directement au scanner.',
      importExcelBtn: 'Importer Excel',
      scanPhotoBtn: 'Scanner une feuille',
    },
    history: {
      title: 'Historique des relevés',
      subtitle: 'Consultez et rouvrez vos relevés sauvegardés dans le fichier local.',
      countLabel: (count) =>
        `${count} relevé${count > 1 ? 's' : ''} · Stockage fichier local`,
      searchPh: 'Rechercher classe, matière, élève…',
      sortNewest: 'Plus récents',
      sortOldest: 'Plus anciens',
      sortClass: 'Classe (A–Z)',
      clearAllBtn: 'Tout effacer',
      confirmClearBtn: 'Confirmer',
      cancelBtn: 'Annuler',
      emptyTitle: 'Aucun relevé enregistré',
      emptySub:
        'Chaque feuille de notes scannée est sauvegardée automatiquement dans le fichier local.',
      scanFirstBtn: 'Scanner un relevé',
      noMatchTitle: 'Aucun relevé correspondant à votre recherche.',
      retryBtn: 'Réessayer',
      loadErr: 'Impossible de charger l’historique local.',
      deleteErr: 'Impossible de supprimer ce relevé.',
      openBtn: 'Ouvrir',
      excelBtn: 'Excel',
      deleteBtn: 'Supprimer',
      confirmDeleteBtn: 'Confirmer',
      studentsUnit: (count) => `${count} élève${count > 1 ? 's' : ''}`,
      colsUnit: (count) => `${count} col.`,
      pagesUnit: (count) => `${count} page${count > 1 ? 's' : ''}`,
      avgLabel: 'Moy.',
      savedPreviewLabel: 'Aperçu sauvegardé',
      activeLabel: 'En cours',
    },
    auth: {
      setupTitle: 'Configuration de l’administrateur',
      setupSub: 'Créez le compte administrateur principal pour protéger l’application et gérer les accès.',
      setupSubmit: 'Créer le compte administrateur',
      setupHint: 'Cet écran n’apparaît qu’une seule fois lors du premier démarrage.',
      loginTitle: 'Connexion sécurisée',
      loginSub: 'Connectez-vous avec votre compte administrateur ou utilisateur pour accéder à SmartRelevéScan.',
      loginSubmit: 'Se connecter',
      usernameLabel: 'Identifiant',
      usernamePh: 'admin ou nom.utilisateur',
      displayNameLabel: 'Nom complet',
      displayNamePh: 'Administrateur principal',
      passwordLabel: 'Mot de passe',
      passwordSetupPh: 'Minimum 8 caractères',
      passwordLoginPh: 'Votre mot de passe',
      showPassword: 'Afficher',
      hidePassword: 'Masquer',
      loadingStatus: 'Vérification de la sécurité…',
      errRequired: 'Veuillez remplir tous les champs requis.',
      errSetupMinLen: 'Le mot de passe administrateur doit contenir au moins 8 caractères.',
      changePwdTitle: 'Modifier mon mot de passe',
      changePwdSub: 'Mettez à jour votre mot de passe personnel pour sécuriser votre compte.',
      currentPwdLabel: 'Mot de passe actuel',
      currentPwdPh: 'Saisissez votre mot de passe actuel',
      newPwdLabel: 'Nouveau mot de passe',
      newPwdPh: (minLen) => `Minimum ${minLen} caractères`,
      confirmPwdLabel: 'Confirmer le nouveau mot de passe',
      confirmPwdPh: 'Ressaisissez le nouveau mot de passe',
      savePwdBtn: 'Enregistrer le mot de passe',
      savingPwdBtn: 'Mise à jour…',
      closeBtn: 'Fermer',
      pwdMismatchErr: 'Les deux nouveaux mots de passe ne correspondent pas.',
      pwdMinLenErr: (minLen) =>
        `Le nouveau mot de passe doit contenir au moins ${minLen} caractères.`,
      pwdChangedSuccess: 'Votre mot de passe a été modifié avec succès.',
      envAdminReadOnlyNote:
        'Ce compte administrateur principal est géré par les variables serveur (Settings -> Secrets).',
    },
    admin: {
      title: 'Paramètres administrateur',
      subtitle: 'Page réservée à l’administrateur : créez, activez ou désactivez les comptes autorisés à utiliser l’application.',
      statTotal: 'Comptes créés',
      statActive: 'Actifs',
      statDisabled: 'Désactivés',
      createTitle: 'Créer un compte utilisateur',
      createSub: 'Ajoutez un enseignant ou opérateur autorisé à se connecter.',
      displayNameLabel: 'Nom complet',
      displayNamePh: 'Ex. Nadia El Amrani',
      usernameLabel: 'Identifiant de connexion',
      usernamePh: 'ex. nadia.amrani',
      passwordLabel: 'Mot de passe initial',
      passwordPh: 'Minimum 6 caractères',
      generatePwdBtn: 'Générer',
      activeOnCreateLabel: 'Compte actif dès la création',
      createBtn: 'Créer le compte',
      creatingBtn: 'Création…',
      createdSuccess: (username) => `Compte « ${username} » créé avec succès.`,
      usersTitle: 'Comptes utilisateurs',
      searchPh: 'Rechercher un compte…',
      filterAll: 'Tous',
      filterActive: 'Actifs',
      filterDisabled: 'Désactivés',
      emptyTitle: 'Aucun compte utilisateur créé',
      emptySub: 'Créez un premier compte à gauche pour autoriser d’autres utilisateurs à accéder à SmartRelevéScan.',
      noMatch: 'Aucun compte ne correspond à ce filtre.',
      statusActive: 'Actif',
      statusDisabled: 'Désactivé',
      activateBtn: 'Activer',
      deactivateBtn: 'Désactiver',
      resetPwdBtn: 'Mot de passe',
      resetPwdPh: 'Nouveau mot de passe (min. 6)',
      savePwdBtn: 'Enregistrer',
      pwdUpdatedMsg: (username) => `Mot de passe de « ${username} » mis à jour.`,
      deleteBtn: 'Supprimer',
      confirmDeleteBtn: 'Confirmer',
      cancelBtn: 'Annuler',
      createdAtLabel: 'Créé le',
      lastLoginLabel: 'Dernière connexion',
      neverLoggedIn: 'Jamais connecté',
      settingsTitle: 'Sécurité du compte administrateur',
      settingsEnvManagedNote: 'Le mot de passe administrateur est défini via les secrets serveur (Paramètres > Secrets).',
      settingsUsernameLabel: 'Identifiant administrateur',
      currentPwdLabel: 'Mot de passe actuel',
      newPwdLabel: 'Nouveau mot de passe (min. 8 car.)',
      updateAdminPwdBtn: 'Mettre à jour le mot de passe',
      adminPwdUpdated: 'Mot de passe administrateur mis à jour.',
    },
    errors: {
      extractFailed: 'Échec de l’analyse.',
      genericAnalyze: 'Erreur lors de l’analyse.',
      clipboardDenied: 'Presse-papier bloqué.',
    },
  },
  ar: {
    brand: 'ماسح النقط الذكي',
    pageTitle: 'ماسح النقط الذكي — كشوف النقط إلى Excel',
    nav: {
      capture: 'مسح',
      table: 'الجدول',
      excelReady: 'Excel (جاهز)',
      excelEmpty: 'ملف Excel',
      history: 'السجل',
      admin: 'الإدارة',
      guide: 'مساعدة',
      pasteInExcel: 'لصق في Excel',
      importPhoto: 'مسح',
      logout: 'خروج',
      changePassword: 'تغيير كلمة المرور',
      roleAdmin: 'مسؤول',
      roleUser: 'مستخدم',
      themeToggleDark: 'تفعيل الوضع الداكن',
      themeToggleLight: 'تفعيل الوضع الفاتح',
    },
    mobileNav: {
      capture: 'مسح',
      table: 'الجدول',
      history: 'السجل',
      excel: 'Excel',
      admin: 'الإدارة',
      guide: 'مساعدة',
    },
    footer: {
      copyright: (year) => `© ${year} ماسح النقط الذكي (SmartRelevéScan). جميع الحقوق محفوظة.`,
      tagline: 'الرقمنة الذكية لكشوف النقاط المكتوبة بخط اليد إلى Excel.',
      promoBtn: 'إعلان التطبيق (FR / EN / AR)',
      promoModalTitle: 'معاينة الإعلان الترويجي (FR / EN / AR)',
      promoDownloadBtn: 'تحميل',
      promoCloseBtn: 'إغلاق',
      promoExportTitle: 'صيغ التحميل المتاحة',
      promoExportPng: 'صورة PNG (.png)',
      promoExportPdf: 'مستند PDF (.pdf)',
      promoExportTxt: 'نص عادي (.txt)',
      promoExportHtml: 'صفحة ويب (.html)',
      promoExportPrint: 'طباعة / حفظ PDF',
      promoExporting: 'جاري التجهيز...',
      promoExportSuccess: 'تم بدء التحميل بنجاح!',
    },
    capture: {
      kicker: 'مسح النقط ← Excel',
      title: 'مسح ولصق النقط في Excel',
      subtitle: 'استورد ملف .xlsx ثم صوّر كشف النقط المكتوب باليد.',
      excelSectionTitle: '1. ملف Excel المرجعي (.xlsx)',
      optionalBeforeScan: 'اختياري',
      excelDetectedInfo: (cols, rows) => `${cols} أعمدة · ${rows} تلميذاً`,
      excelMultiSheetInfo: (sheets, cols, rows) =>
        `${sheets} أوراق · ${cols} أعمدة · ${rows} تلميذاً`,
      sheetSelectLabel: 'الورقة المستهدفة',
      change: 'تغيير',
      importExcelBtn: 'استيراد ملف .xlsx',
      importExcelSub: 'كشف اللائحة والأعمدة الفارغة',
      choose: 'استيراد',
      scaleLabel: '2. السُلّم',
      customScaleAria: 'السلم',
      appendLabel: 'إضافة إلى اللائحة الحالية (صفحة إضافية)',
      backToTable: 'العودة للجدول',
      tabUpload: 'صورة',
      tabCamera: 'كاميرا',
      rotate90: 'تدوير',
      autoCrop: 'قص تلقائي',
      autoCropping: 'جاري القص…',
      undoCrop: 'استعادة',
      cropApplied: 'تم تحديد الورقة وتقويمها.',
      cropNoEdges: 'الصورة مستقيمة بالفعل أو الحواف غير واضحة.',
      enhanceScan: 'وضوح HD',
      enhancingScan: 'جاري التحسين…',
      enhanceApplied: 'تم تحسين الإضاءة والتباين والوضوح.',
      autoEnhanceOcr: 'وضع المسح فائق الدقة تلقائياً (تحسين التباين والوضوح قبل القراءة)',
      changePhoto: 'حذف',
      previewAlt: 'معاينة الكشف',
      analyzingTitle: 'جاري القراءة…',
      analyzingSub: 'استخراج الأسماء والنقط.',
      checkOrientation: 'اتجاه الورقة صحيح؟',
      identifyBtn: 'استخراج النقط',
      identifyingBtn: 'جاري المسح…',
      dropTitle: 'أسقط صورة هنا',
      dropSub: 'JPG, PNG, WEBP أو Ctrl+V',
      choosePhotoBtn: 'اختيار ملف',
      retryCamera: 'إعادة',
      switchCamera: 'كاميرا',
      capturePhotoBtn: 'التقاط',
      errNotImage: 'ملف صورة غير صالح.',
      errNotXlsx: 'يرجى اختيار ملف .xlsx.',
      errReadExcel: 'تعذّر قراءة ملف Excel.',
      errRotate: 'تعذّر التدوير.',
      errCameraUnsupported: 'الكاميرا غير مدعومة.',
      errCameraDenied: 'تم رفض إذن الكاميرا.',
    },
    inspector: {
      noSource: 'لا توجد صورة',
      importPhoto: 'استيراد',
      originalDoc: 'الأصلية',
      zoomOut: 'تصغير',
      zoomIn: 'تكبير',
      rotate90: 'تدوير 90°',
      autoCrop: 'قص تلقائي',
      undoCrop: 'استعادة الأصل',
      cropApplied: 'تم قص الورقة وتقويمها.',
      cropNoEdges: 'الورقة مؤطرة بالفعل.',
      resetView: 'ضبط',
      addPage: 'صفحة',
    },
    spreadsheet: {
      unnamedClass: 'القسم',
      subjectDefault: 'المادة',
      scalePrefix: 'السلم',
      sheetDefaultTitle: 'النقط المستخرجة',
      copied: 'تم النسخ',
      copyBtn: 'نسخ',
      pasteInMyExcel: 'لصق في Excel',
      importExcelAndPaste: 'استيراد Excel',
      hideHeader: 'إخفاء التفاصيل',
      editHeader: 'تفاصيل',
      metaClass: 'القسم',
      metaClassPh: 'الثالثة أ',
      metaSubject: 'المادة',
      metaSubjectPh: 'الرياضيات',
      metaPeriod: 'الدورة',
      metaPeriodPh: 'د1',
      metaSchool: 'المؤسسة',
      metaSchoolPh: 'المدرسة',
      metaTeacher: 'الأستاذ',
      metaTeacherPh: 'الاسم',
      metaScale: 'السلم',
      kpiStudents: 'التلاميذ',
      kpiAvg: 'المعدل',
      kpiMinMax: 'أدنى – أعلى',
      kpiPass: 'النجاح',
      uncertainAlert: (count) => `${count} نقطة للمراجعة.`,
      showAll: 'الكل',
      filterUncertain: 'للمراجعة',
      validateAll: 'تأكيد',
      searchPh: 'بحث…',
      sortOriginal: 'ترتيب الورقة',
      sortName: 'الاسم (أ–ي)',
      sortAvgDesc: 'المعدل (↓)',
      addColumn: 'عمود',
      addStudent: 'تلميذ',
      selectedColumn: 'العمود:',
      colScale: 'من:',
      colCoef: 'المعامل:',
      deleteCol: 'حذف',
      close: 'تم',
      thNum: 'ر',
      thLastName: 'النسب',
      thFirstName: 'الاسم',
      thAvg: 'المعدل',
      thRank: 'الرتبة',
      thObs: 'ملاحظة',
      noMatch: 'لا توجد نتائج.',
      lastNamePh: 'النسب',
      firstNamePh: 'الاسم',
      outOfRangeTitle: (max) => `أكبر من /${max}`,
      uncertainTitle: 'للمراجعة',
      deleteStudentTitle: 'حذف',
      extractionNotes: 'ملاحظة: ',
      newEvalPrefix: 'نقطة',
      saveHistory: 'حفظ',
      savedHistory: 'محفوظ',
      savingHistory: 'جاري الحفظ…',
      spellCheckBtn: 'تدقيق الأسماء',
      spellSummaryBanner: (corrected, suggestions, unmatched) => {
        const parts: string[] = [];
        if (corrected > 0) parts.push(`تم تصحيح ${corrected} اسم`);
        if (suggestions > 0) parts.push(`${suggestions} اقتراح`);
        if (unmatched > 0) parts.push(`${unmatched} غير موجود في Excel`);
        return parts.join(' · ');
      },
      applyAllSuggestions: 'تطبيق الكل',
      dismissSpellBanner: 'تم',
      spellVerifiedTitle: 'الاسم مطابق لملف Excel',
      spellCorrectedFrom: (orig) => `المسح: ${orig}`,
      revertOcrBtn: 'تراجع',
      spellSuggestionPrefix: '←',
      applySuggestionTitle: 'اعتماد الاسم من Excel',
      spellUnmatchedHint: 'غير مدرج في Excel',
      obsManageBtn: 'إدارة الملاحظات',
      obsModalTitle: 'إدارة ملاحظات وتقديرات التلاميذ',
      obsScaleSubtitle: 'سلم التقديرات المعتمد على مقياس 10 (يتكيف تلقائياً مع سلم القسم).',
      obsScaleHeader: 'سلم الملاحظات والتقديرات',
      obsAutoApplyTitle: 'التطبيق التلقائي للملاحظات',
      obsAutoApplyDesc: 'تعبئة الملاحظات لجميع التلاميذ بناءً على المعدل العام المحسوب وسلّم التقديرات.',
      obsFillEmptyOnly: 'ملء الملاحظات الفارغة فقط (مستحسن)',
      obsOverwriteAll: 'استبدال جميع الملاحظات الحالية',
      obsLangArabic: 'الملاحظات بالعربية (ممتاز، جيد جدا...)',
      obsLangFrench: 'الملاحظات بالفرنسية (Excellent, Très bien...)',
      obsApplyBtn: (count) => `تطبيق على ${count} تلميذاً`,
      obsAppliedToast: (count) => `تم تطبيق الملاحظات بنجاح على ${count} تلميذاً!`,
      obsClearBtn: 'مسح الملاحظات',
      obsClearedToast: 'تم مسح جميع الملاحظات بنجاح.',
      obsQuickPick: 'اختيار ملاحظة سريعة:',
      obsTierCount: (count, percent) => `${count} تلميذاً (${percent}%)`,
    },
    dashboard: {
      title: 'إحصائيات القسم',
      summary: (total, graded, absent) =>
        `${total} تلميذ · ${graded} منقّط${absent > 0 ? ` · ${absent} غائب` : ''}`,
      collapse: 'إخفاء',
      expand: 'إظهار',
      avgLabel: 'المعدل العام',
      medianSub: (val) => `الوسيط: ${val}`,
      highestLabel: 'أعلى نقطة',
      lowestLabel: 'أدنى نقطة',
      passRateLabel: 'نسبة النجاح',
      passSub: (passed, graded, threshold) => `${passed}/${graded} (≥ ${threshold})`,
      distributionLabel: 'توزيع النقط',
      bucketBelow: '< 50%',
      bucketPassable: '50–59%',
      bucketAssezBien: '60–69%',
      bucketBienPlus: '≥ 70%',
      noGradesYet: 'لا توجد نقط رقمية بعد.',
      emptyTitle: 'لا يوجد جدول نقط مفتوح حالياً',
      emptySub: 'امسح ورقة نقط بالكاميرا، أو أنشئ جدولاً فارغاً، أو افتح سجلاً محفوظاً من السجل.',
      scanBtn: 'مسح ورقة نقط',
      createBlankBtn: 'جدول جديد فارغ',
      loadFromExcelBtn: (sheetName, count) => `تحميل اللائحة من «${sheetName}» (${count} تلميذ)`,
      openHistoryBtn: 'فتح السجل',
      exportPdfBtn: 'تصدير PDF',
      exportingPdf: 'جاري التجهيز…',
      pdfError: 'تعذّر إنشاء ملف PDF حالياً.',
      chartHistogramTitle: 'مدرج تكراري للنقط',
      chartSectorTitle: 'توزيع النقط (دائري)',
      chartStudentsUnit: (count) => `${count} تلميذ`,
      chartPassCenter: 'النجاح',
    },
    injector: {
      title: 'اللصق في Excel',
      subtitle: 'ضع النقط في الأعمدة الفارغة مع الحفاظ على تنسيق الملف.',
      backToTable: 'الجدول',
      goToCapture: 'مسح',
      step1Title: '1. ملف المرجع (.xlsx)',
      step1Info: (fileName, sheetName, cols) => `${fileName} · ${sheetName} · ${cols} أعمدة`,
      step1Hint: 'استورد ملف .xlsx المستهدف.',
      changeExcel: 'تغيير',
      dropExcelTitle: 'أسقط ملف .xlsx هنا',
      dropExcelSub: 'يتم الحفاظ على الصيغ والتنسيق.',
      browseXlsx: 'تصفح (.xlsx)',
      sheetLabel: 'الورقة',
      linesCount: (count) => `${count} صفوف`,
      headerRowLabel: 'صف العناوين',
      startRowLabel: 'أول تلميذ',
      readyTitle: (fileName) => `${fileName} جاهز`,
      readySub: 'امسح الآن ورقة النقط اليدوية.',
      goCaptureBtn: 'مسح صورة',
      step2Title: '2. الأعمدة المستهدفة',
      modeMatchTitle: 'مطابقة التلاميذ',
      modeSeqTitle: 'بالتتابع',
      appendUnmatched: 'إضافة غير المطابقين للأسفل',
      mappingTitle: 'أعمدة النقط',
      notePrefix: 'نقطة',
      dontPaste: '— تجاهل —',
      formulaTag: '(صيغة)',
      colLetterPrefix: 'عمود',
      fieldFullName: 'الاسم الكامل',
      fieldLastName: 'النسب',
      fieldFirstName: 'الاسم',
      fieldMatricule: 'مسار / الرمز',
      fieldNumero: 'الرقم',
      fieldObs: 'الملاحظة',
      ignoreOption: '— تجاهل —',
      injecting: 'تصدير…',
      injectBtn: 'تحميل Excel (.xlsx)',
      copiedClipboard: 'تم النسخ',
      copyFallbackBtn: 'نسخ لـ Excel',
      step3Title: '3. المعاينة',
      matchSummary: (matched, total) => `${matched}/${total} مطابق`,
      seqSummary: (startRow) => `ابتداءً من الصف ${startRow}`,
      unmatchedCount: (count) => `${count} غير مطابق`,
      thStudentPhoto: 'من الصورة',
      thTargetRow: 'الصف',
      thIgnored: 'متجاهل',
      rowPrefix: (r) => `ص${r}`,
      successInjected: (count, outputName) => `تم تصدير ${count} صف(وف) في ${outputName}.`,
      errFormatXlsx: 'صيغة .xlsx مطلوبة.',
      errReadXlsx: 'ملف غير مقروء.',
      errRereadRows: 'تعذّر إعادة القراءة.',
      errInject: 'خطأ في التصدير.',
      emptyColTag: '(فارغ)',
      onlyFillEmptyLabel: 'الخانات الفارغة فقط',
      pasteOnlyGradesLabel: 'النقط والملاحظات فقط (الحفاظ على التلاميذ والتنسيق)',
      idColumnsSummary: 'أعمدة التعرف',
      thReferenceStudent: 'التلميذ (Excel)',
      thScannedSource: 'المطابقة',
      noScanMatch: '— لا يوجد —',
      existingKept: 'محفوظ',
      referenceSummary: (rows, emptyCols) => `${rows} تلميذاً · ${emptyCols} فارغ`,
      multiSheetCount: (count) => `${count} أوراق في هذا الملف`,
      savedSheetsList: (names) => `الأوراق الجاهزة في الملف: ${names}`,
      saveSheetAndNext: 'حفظ هذه الورقة ومسح ورقة أخرى',
      sheetSavedNotice: (sheetName, count) =>
        `تم حفظ الورقة « ${sheetName} » (${count} صفوف). امسح الورقة التالية ثم حمّل الملف كاملاً.`,
      successMultiSheetInjected: (count, sheetsCount, outputName) =>
        `تم تصدير ${count} صف(وف) عبر ${sheetsCount} أوراق في ${outputName}.`,
      sheetFilledTag: 'مملوءة',
      obsBySheetTitle: 'الملاحظات حسب كل ورقة',
      obsBasisSheetLabel: (sheetName) => `ورقة « ${sheetName} »`,
      obsSheetAvgOption: (sheetName) => `معدل (${sheetName})`,
      otherScannedColsGroup: 'نقط أخرى ممسوحة',
      obsBasisLabel: 'الملاحظات تتبع نقطة :',
      obsGlobalAvgOption: 'المعدل العام (جميع النقط)',
      obsAutoCalcLabel: 'ملء الملاحظات تلقائياً',
    },
    guide: {
      title: 'الدليل التفاعلي للاستخدام',
      subtitle: 'اتبع الخطوات المصوّرة وجرّب كل أداة بشكل تفاعلي مباشرة من هنا.',
      progressLabel: (current, total, completed) =>
        `الخطوة ${current} من ${total} · تم إكمال ${completed} من ${total}`,
      prevBtn: 'السابق',
      nextBtn: 'التالي',
      markDoneBtn: 'تم فهم الخطوة',
      doneLabel: 'مكتملة',
      resetTourBtn: 'إعادة الضبط',
      hotspotsToggleOn: 'إخفاء العلامات',
      hotspotsToggleOff: 'إظهار علامات التوضيح',
      hotspotHint: 'انقر على أي رقم فوق الصورة لعرض الشرح المرتبط به.',
      sandboxTitle: 'تجربة تفاعلية',
      tipsTitle: 'أهم النقاط',
      faqTitle: 'أسئلة شائعة ونصائح عملية',
      steps: [
        {
          id: 'excel',
          shortLabel: '01. Excel',
          title: '01. استيراد ملف Excel المرجعي',
          duration: 'دقيقة 1',
          summary:
            'ابدأ بتحميل ملف .xlsx المعتاد لديك. يتعرف التطبيق تلقائياً على أوراق العمل ولائحة التلاميذ والأعمدة الفارغة المخصصة للنقط دون المساس بالتنسيق أو الصيغ.',
          imageAlt: 'حاسوب يعرض جدول Excel منظم بجانب لائحة التلاميذ',
          tips: [
            'استورد ملفاً بورقة واحدة أو عدة أوراق (مثلاً القسم أ، القسم ب) من تبويب «مسح» أو «ملفي Excel».',
            'تُستعمل أسماء التلاميذ الموجودة في ملف Excel كمرجع لتصحيح أخطاء القراءة تلقائياً.',
            'تبقى جميع الصيغ الحسابية (المعدلات، الرتب، الألوان) محفوظة كما هي عند التصدير.',
          ],
          ctaLabel: 'فتح ملفي Excel',
          actionTarget: 'injection',
          hotspots: [
            {
              xPercent: 28,
              yPercent: 34,
              label: 'أعمدة التعرف',
              detail: 'تبقى أعمدة الاسم والنسب ورقم مسار محفوظة دون تعديل.',
            },
            {
              xPercent: 48,
              yPercent: 32,
              label: 'الأعمدة الفارغة',
              detail: 'يتم اقتراح الأعمدة الفارغة تلقائياً لاستقبال النقط الممسوحة.',
            },
            {
              xPercent: 74,
              yPercent: 52,
              label: 'لائحة المرجع',
              detail: 'تُستعمل للتحقق من التهجئة الصحيحة للأسماء أثناء المسح.',
            },
          ],
        },
        {
          id: 'capture',
          shortLabel: '02. المسح',
          title: '02. التصوير والتأطير التلقائي واختيار السلم',
          duration: 'دقيقة 1',
          summary:
            'التقط صورة واضحة لورقة النقط اليدوية أو استوردها من جهازك. قبل التحليل، اختر السلم المناسب (/10 أو /20 أو /40) واستعمل التأطير التلقائي لتقويم الورقة.',
          imageAlt: 'هاتف ذكي يلتقط صورة لورقة نقط مكتوبة بخط اليد فوق المكتب',
          tips: [
            'اختر سلم التنقيط مباشرة: /10 أو /20 أو /40 (أو قيمة مخصصة).',
            'انقر على «تأطير تلقائي» لاكتشاف حواف الورقة وتقويم زاوية الصورة.',
            'للكشوف من عدة صفحات، فعّل خيار الإضافة إلى الجدول الحالي.',
          ],
          ctaLabel: 'فتح الماسح',
          actionTarget: 'capture',
          hotspots: [
            {
              xPercent: 49,
              yPercent: 50,
              label: 'توجيه الكاميرا',
              detail: 'ضع الورقة بشكل مستوٍ تحت إضاءة متجانسة دون ظل الهاتف.',
            },
            {
              xPercent: 60,
              yPercent: 50,
              label: 'كشف الحواف',
              detail: 'زر التأطير التلقائي يزيل الخلفية ويقوّم استقامة الورقة.',
            },
            {
              xPercent: 39,
              yPercent: 48,
              label: 'الفرنسية والعربية',
              detail: 'قراءة الأسماء والنقط المكتوبة يدوياً باللغتين العربية والفرنسية.',
            },
          ],
        },
        {
          id: 'table',
          shortLabel: '03. الجدول',
          title: '03. مراجعة النقط والأسماء والإحصائيات',
          duration: 'دقيقتان',
          summary:
            'يعرض تبويب «الجدول» الصورة الأصلية مع إمكانية التكبير بجانب جدول قابل للتعديل، إضافة إلى لوحة إحصائيات القسم (المعدل، أعلى وأدنى نقطة، نسبة النجاح) بشكل فوري.',
          imageAlt: 'شاشة منقسمة تعرض الورقة الممسوحة على اليسار وجدول النقط والرسوم البيانية على اليمين',
          tips: [
            'استعمل فلتر «بحاجة للمراجعة» لتدقيق النقط غير المؤكدة فقط بسرعة.',
            'انقر على «التحقق من الأسماء» لتطبيق التصحيحات المطابقة للائحة Excel.',
            'تابع فوراً المعدل العام والوسيط وأعلى وأدنى نقطة وتوزيع النقط.',
          ],
          ctaLabel: 'الانتقال إلى الجدول',
          actionTarget: 'tableau',
          hotspots: [
            {
              xPercent: 39,
              yPercent: 38,
              label: 'معاين الصورة',
              detail: 'كبّر أو أدر الصورة الأصلية للتأكد من أي رقم يدوي.',
            },
            {
              xPercent: 61,
              yPercent: 35,
              label: 'تعديل مباشر',
              detail: 'عدّل أي اسم أو نقطة بنقرة واحدة مع إعادة حساب فورية.',
            },
            {
              xPercent: 61,
              yPercent: 63,
              label: 'إحصائيات القسم',
              detail: 'حساب تلقائي للمعدل العام ونسبة النجاح وتوزيع النقط.',
            },
          ],
        },
        {
          id: 'export',
          shortLabel: '04. التصدير',
          title: '04. مطابقة التلاميذ والتصدير إلى Excel',
          duration: 'دقيقة 1',
          summary:
            'طابق كل تلميذ ممسوح مع صفّه داخل ملف Excel ثم حمّل الملف المكتمل. في الملفات متعددة الأوراق، احفظ كل قسم قبل تحميل المصنف دفعة واحدة.',
          imageAlt: 'ملفات متعددة الأوراق وجهاز لوحي يعرض علامات التحقق الخضراء بجانب التلاميذ',
          tips: [
            'اختر وضع «مطابقة التلاميذ» أو «بالتتابع» حسب بنية جدولك.',
            'أبقِ خيار «الخانات الفارغة فقط» مفعلاً لحماية النقط المسجلة مسبقاً.',
            'عند تعدد الأقسام، اضغط «حفظ هذه الورقة ومسح ورقة أخرى» ثم صدّر الملف كاملاً.',
          ],
          ctaLabel: 'الذهاب إلى التصدير',
          actionTarget: 'injection',
          hotspots: [
            {
              xPercent: 45,
              yPercent: 36,
              label: 'تعدد الأوراق',
              detail: 'تُحفظ كل ورقة قسم في الذاكرة قبل التصدير النهائي.',
            },
            {
              xPercent: 63,
              yPercent: 62,
              label: 'معاينة المطابقة',
              detail: 'تأكد من مطابقة التلاميذ قبل تنزيل ملف .xlsx النهائي.',
            },
          ],
        },
        {
          id: 'history',
          shortLabel: '05. السجل والأمان',
          title: '05. السجل المحلي وحماية الحسابات',
          duration: 'دقيقة 1',
          summary:
            'يُحفظ كل كشف ممسوح تلقائياً في السجل المحلي للرجوع إليه لاحقاً دون إعادة التصوير. كما أن التطبيق محمي بحسابات مستخدمين يديرها المسؤول.',
          imageAlt: 'ملفات أرشيف مرتبة بجانب حاسوب محمول يعرض متابعة السجلات',
          tips: [
            'يمكنك إعادة فتح أي كشف قديم من «السجل» لتعديله أو تصديره إلى Excel.',
            'سجّل الخروج من الزر أعلى الشاشة عند الانتهاء على حاسوب مشترك.',
            'يظهر تبويب «الإدارة» للمسؤول فقط لإنشاء حسابات المستخدمين وتفعيلها أو تعطيلها.',
          ],
          ctaLabel: 'فتح السجل',
          actionTarget: 'historique',
          hotspots: [
            {
              xPercent: 32,
              yPercent: 52,
              label: 'دخول محمي',
              detail: 'يدخل كل مستخدم ببياناته الممنوحة من طرف المسؤول.',
            },
            {
              xPercent: 74,
              yPercent: 48,
              label: 'أرشيف فوري',
              detail: 'تبقى جميع الكشوف الممسوحة متاحة للفتح والمراجعة لاحقاً.',
            },
          ],
        },
      ],
      simExcel: {
        singleSheet: 'ورقة واحدة',
        multiSheet: 'عدة أوراق (قسمان)',
        sheetLabel: 'الورقة النشطة:',
        clickColHint: 'انقر على أي عمود أدناه لمعرفة دوره:',
        preservedNote: 'عمود محفوظ كما هو دون أي تعديل.',
        filledNote: 'عمود مستهدف لاستقبال النقط الممسوحة.',
        colStudent: 'الاسم والنسب (مرجع)',
        colFormula: 'المعدل (صيغة)',
        colTarget: 'الفرض 1 (فارغ)',
      },
      simCapture: {
        scaleTitle: 'جرّب اختيار السلم:',
        tiltBtn: 'محاكاة صورة مائلة',
        cropBtn: 'تطبيق التأطير التلقائي',
        croppedStatus: 'تم كشف حواف الورقة وتقويم الاستقامة بنجاح.',
        tiltedStatus: 'الورقة مائلة على المكتب · اضغط على التأطير التلقائي.',
      },
      simTable: {
        ocrFlagLabel: 'اقتراح تصحيح من Excel:',
        applySpellBtn: 'تصحيح إلى «BENALI Karim»',
        spellAppliedLabel: 'تم التحقق من الاسم · BENALI Karim',
        uncertainLabel: 'نقطة يدوية بحاجة لتأكيد:',
        validateGradeBtn: 'تأكيد 8.5 / 10',
        validatedGradeLabel: 'تم تأكيد النقطة · 8.5 / 10',
        avgPreview: 'معاينة المعدل:',
        passPreview: 'نسبة النجاح:',
      },
      simExport: {
        modeMatch: 'مطابقة التلاميذ',
        modeSeq: 'بالتتابع',
        matchedStatus: 'تمت مطابقة 3/3 تلاميذ تلقائياً حسب الاسم',
        seqStatus: 'توضع النقط صفاً بصف ابتداءً من الصف 2',
        sheetReadyBtn: 'حفظ هذه الورقة (القسم أ)',
        sheetReadyDone: 'الورقة أ جاهزة داخل الملف',
        downloadReadyNote: 'تبقى جميع الصيغ والحدود الأصلية في Excel سليمة.',
      },
      simChecklist: [
        {
          q: 'كيف أحصل على أدق قراءة للنقط اليدوية؟',
          a: 'ضع الورقة بشكل مستوٍ على خلفية متباينة، وتجنب ظل الهاتف، واستخدم «تأطير تلقائي» قبل بدء التحليل.',
        },
        {
          q: 'ماذا أفعل إذا احتوى ملف Excel على عدة أقسام؟',
          a: 'استورد الملف كاملاً، اختر القسم الأول وامسح ورقته، ثم اضغط «حفظ هذه الورقة ومسح ورقة أخرى» وبعد إنهاء جميع الأقسام حمّل الملف النهائي.',
        },
        {
          q: 'ماذا أفعل إذا تعذر على أحد المستخدمين تسجيل الدخول؟',
          a: 'يمكن للمسؤول التحقق من تبويب «الإدارة» لتفعيل الحساب أو إعادة تعيين كلمة مرور جديدة فوراً.',
        },
      ],
      ctaTitle: 'هل أنت جاهز لمسح أول كشف؟',
      ctaSub: 'استورد ملف Excel أو انتقل مباشرة إلى الماسح.',
      importExcelBtn: 'استيراد Excel',
      scanPhotoBtn: 'مسح ورقة نقط',
    },
    history: {
      title: 'سجل الكشوف المحفوظة',
      subtitle: 'اطّلع على الكشوف الممسوحة مسبقاً وأعد فتحها من الملف المحلي.',
      countLabel: (count) => `${count} كشف · تخزين في ملف محلي`,
      searchPh: 'ابحث عن القسم، المادة، التلميذ…',
      sortNewest: 'الأحدث',
      sortOldest: 'الأقدم',
      sortClass: 'القسم (أ–ي)',
      clearAllBtn: 'مسح الكل',
      confirmClearBtn: 'تأكيد',
      cancelBtn: 'إلغاء',
      emptyTitle: 'لا توجد كشوف محفوظة',
      emptySub: 'يتم حفظ كل كشف نقط ممسوح تلقائياً في ملف التخزين المحلي.',
      scanFirstBtn: 'مسح كشف نقط',
      noMatchTitle: 'لا توجد نتائج مطابقة للبحث.',
      retryBtn: 'إعادة المحاولة',
      loadErr: 'تعذّر تحميل السجل المحلي.',
      deleteErr: 'تعذّر حذف هذا الكشف.',
      openBtn: 'فتح',
      excelBtn: 'Excel',
      deleteBtn: 'حذف',
      confirmDeleteBtn: 'تأكيد',
      studentsUnit: (count) => `${count} تلميذ`,
      colsUnit: (count) => `${count} أعمدة`,
      pagesUnit: (count) => `${count} صفحات`,
      avgLabel: 'المعدل',
      savedPreviewLabel: 'معاينة محفوظة',
      activeLabel: 'مفتوح',
    },
    auth: {
      setupTitle: 'إعداد حساب المدير',
      setupSub: 'أنشئ حساب المدير الرئيسي لحماية التطبيق وإدارة صلاحيات الوصول.',
      setupSubmit: 'إنشاء حساب المدير',
      setupHint: 'تظهر هذه الشاشة مرة واحدة فقط عند أول تشغيل.',
      loginTitle: 'تسجيل دخول آمن',
      loginSub: 'سجّل الدخول بحساب المدير أو بحساب مستخدم للوصول إلى التطبيق.',
      loginSubmit: 'دخول',
      usernameLabel: 'اسم المستخدم',
      usernamePh: 'admin أو اسم المستخدم',
      displayNameLabel: 'الاسم الكامل',
      displayNamePh: 'المدير الرئيسي',
      passwordLabel: 'كلمة المرور',
      passwordSetupPh: '8 أحرف على الأقل',
      passwordLoginPh: 'كلمة المرور',
      showPassword: 'إظهار',
      hidePassword: 'إخفاء',
      loadingStatus: 'جاري التحقق من الحماية…',
      errRequired: 'يرجى ملء جميع الحقول المطلوبة.',
      errSetupMinLen: 'يجب أن تحتوي كلمة مرور المدير على 8 أحرف على الأقل.',
      changePwdTitle: 'تغيير كلمة المرور',
      changePwdSub: 'حدّث كلمة المرور الشخصية لحماية حسابك.',
      currentPwdLabel: 'كلمة المرور الحالية',
      currentPwdPh: 'أدخل كلمة المرور الحالية',
      newPwdLabel: 'كلمة المرور الجديدة',
      newPwdPh: (minLen) => `${minLen} أحرف على الأقل`,
      confirmPwdLabel: 'تأكيد كلمة المرور الجديدة',
      confirmPwdPh: 'أعد إدخال كلمة المرور الجديدة',
      savePwdBtn: 'حفظ كلمة المرور',
      savingPwdBtn: 'جاري التحديث…',
      closeBtn: 'إغلاق',
      pwdMismatchErr: 'كلمتا المرور الجديدتان غير متطابقتين.',
      pwdMinLenErr: (minLen) =>
        `يجب أن تحتوي كلمة المرور الجديدة على ${minLen} أحرف على الأقل.`,
      pwdChangedSuccess: 'تم تغيير كلمة المرور الخاصة بك بنجاح.',
      envAdminReadOnlyNote:
        'كلمة مرور المدير الرئيسي مضبوطة عبر متغيرات الخادم (Settings -> Secrets).',
    },
    admin: {
      title: 'إعدادات المدير',
      subtitle: 'صفحة حصرية للمدير: أنشئ حسابات المستخدمين وفعّلها أو عطّلها حسب الحاجة.',
      statTotal: 'الحسابات المنشأة',
      statActive: 'مفعّلة',
      statDisabled: 'معطّلة',
      createTitle: 'إنشاء حساب مستخدم',
      createSub: 'أضف حساباً جديداً مصرحاً له باستخدام التطبيق.',
      displayNameLabel: 'الاسم الكامل',
      displayNamePh: 'مثال: نادية العمراني',
      usernameLabel: 'معرّف الدخول',
      usernamePh: 'مثال: nadia.amrani',
      passwordLabel: 'كلمة المرور الأولية',
      passwordPh: '6 أحرف على الأقل',
      generatePwdBtn: 'توليد',
      activeOnCreateLabel: 'تفعيل الحساب مباشرة عند الإنشاء',
      createBtn: 'إنشاء الحساب',
      creatingBtn: 'جاري الإنشاء…',
      createdSuccess: (username) => `تم إنشاء الحساب « ${username} » بنجاح.`,
      usersTitle: 'حسابات المستخدمين',
      searchPh: 'ابحث عن حساب…',
      filterAll: 'الكل',
      filterActive: 'المفعّلة',
      filterDisabled: 'المعطّلة',
      emptyTitle: 'لا توجد حسابات مستخدمين بعد',
      emptySub: 'أنشئ أول حساب مستخدم من النموذج للسماح لأعضاء الفريق بالدخول.',
      noMatch: 'لا يوجد حساب مطابق للبحث.',
      statusActive: 'مفعّل',
      statusDisabled: 'معطّل',
      activateBtn: 'تفعيل',
      deactivateBtn: 'تعطيل',
      resetPwdBtn: 'كلمة المرور',
      resetPwdPh: 'كلمة مرور جديدة (6+)',
      savePwdBtn: 'حفظ',
      pwdUpdatedMsg: (username) => `تم تحديث كلمة مرور « ${username} ».`,
      deleteBtn: 'حذف',
      confirmDeleteBtn: 'تأكيد',
      cancelBtn: 'إلغاء',
      createdAtLabel: 'تاريخ الإنشاء',
      lastLoginLabel: 'آخر دخول',
      neverLoggedIn: 'لم يسجل الدخول بعد',
      settingsTitle: 'أمان حساب المدير',
      settingsEnvManagedNote: 'كلمة مرور المدير مضبوطة عبر متغيرات الخادم (Settings > Secrets).',
      settingsUsernameLabel: 'معرّف المدير',
      currentPwdLabel: 'كلمة المرور الحالية',
      newPwdLabel: 'كلمة المرور الجديدة (8 أحرف على الأقل)',
      updateAdminPwdBtn: 'تحديث كلمة المرور',
      adminPwdUpdated: 'تم تحديث كلمة مرور المدير.',
    },
    errors: {
      extractFailed: 'فشل التحليل.',
      genericAnalyze: 'حدث خطأ أثناء التحليل.',
      clipboardDenied: 'تم رفض الحافظة.',
    },
  },
};
