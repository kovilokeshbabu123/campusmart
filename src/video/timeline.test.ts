import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLOOD_GROUPS,
  BRAND_ASSETS,
  CAMPUS_PICKUP_SPOTS,
  CAMPUS_STAY_OPTIONS,
  ITEM_CONDITIONS,
  MARKETPLACE_ITEMS,
  PASSOUT_YEARS,
  PICKUP_TIME_SLOTS,
  RETURN_TIME_SLOTS,
  SCENES,
  STUDY_YEARS,
  TOTAL_DURATION,
  formatPassoutRange,
  getYearsToPassoutLabel,
  parsePassoutRange,
  suggestPassoutRange,
  suggestPassoutYear,
  VEMU_BLOCK_DIRECTORY,
  VEMU_COLLEGE_EVENTS,
  VEMU_DEPARTMENTS,
  buildEventPassSmsMessage,
  buildIdCardSmsMessage,
  buildLostFoundSmsMessage,
  buildMobileAppShareUrl,
  resolvePhoneLinkUrl,
  DEV_APP_URL,
  PUBLIC_SHARED_APP_URL,
  isDevPreviewOrigin,
  buildMobileInstallSmsMessage,
  buildDigitalAssetLinks,
  buildPlayStoreBubblewrapCommand,
  buildTwaManifestConfig,
  buildCapacitorAppConfig,
  buildOfferSmsMessage,
  buildOrderSmsMessage,
  buildRequestFulfillSmsMessage,
  buildSellerListingSmsMessage,
  buildSmsQrPayload,
  buildSmsUri,
  buildWhatsAppUri,
  buildTelUri,
  buildStudentIdCardPayload,
  buildUpiPaymentUri,
  buildWebSmsLaunchUrl,
  calculateAttendanceMargin,
  MAX_RENT_DEPOSIT_INR,
  RENT_PERIOD_OPTIONS,
  calculateCartDepositTotal,
  calculateCartPayableTotal,
  calculateCartTotal,
  calculateOrderHistoryStats,
  clamp01,
  compactSmsMessageForQr,
  detectMobilePlatform,
  filterMarketplaceItems,
  filterOrdersForHistory,
  formatListingPriceLabel,
  formatReturnDateLabel,
  formatTimecode,
  getEarliestReturnDate,
  getIsoDateDaysFromNow,
  getListingModeBadgeLabel,
  getListingSaleStatus,
  getNextUpcomingReturnOrder,
  getNotificationCategoryLabel,
  getReturnDateCountdown,
  isValidIsoDateString,
  getSceneAtTime,
  getSceneProgress,
  interpolateRange,
  normalizeIndianPhone,
  parseQrVerificationSearch,
  sortMarketplaceItems,
  validateAndCreateCollegeEvent,
  validateAndCreateItemRequest,
  validateAndCreateListing,
  validateAndCreateLostFoundPost,
  validateAndCreateOrder,
  validateAndCreateStudyNote,
  validateAndIssueEventPass,
  validateAndRegisterStudent,
  validateOfferPrice,
  validateReturnDate,
  validateUpiIdentifier,
  CAMPUS_MAP_BLOCKS,
  getMapBlockByPickupSpot,
  resolveMarketplacePickupSpot,
  VEMU_BUS_ROUTES,
  filterBusRoutes,
  validateAndCreateCommuteShare,
  buildCommuteShareSmsMessage,
  VEMU_ACADEMIC_MILESTONES,
  VEMU_EMERGENCY_CONTACTS,
  validateStudentLoginInput,
  validateStudentAccountSignup,
  MEETING_VENUES,
  validateAndCreateMeetingNotification,
  filterMeetingNotifications,
  doesMeetingAffectStudent,
  buildMeetingNotificationSmsMessage,
  mergeMeetingLists,
  NOTIFICATION_CATEGORIES,
  createCampusNotification,
  addNotificationDeduplicated,
  filterCampusNotifications,
  countUnreadNotifications,
  countUnreadByCategory,
  markNotificationRead,
  markAllNotificationsRead,
  dismissCampusNotification,
  formatNotificationTime,
  buildNotificationFromMeeting,
  buildAttendanceAlertNotification,
  buildSingleNotificationMobileText,
  buildNotificationMobileDigest,
  getMobileNotificationHint,
  isSafeUploadedImageDataUrl,
  sanitizeHttpUrl,
  isValidMeetingId,
  createRateLimiter,
  APP_VERSION,
  APP_VERSION_CODE,
  APP_RELEASE_NOTES,
  compareSemver,
  isNewerAppRelease,
  isGeolocationPolicyBlocked,
  describeGeolocationError,
  buildGoogleMapsDirectionsUrl,
} from './timeline';

test('total commercial duration stays within 45–60 seconds', () => {
  assert.ok(TOTAL_DURATION >= 45 && TOTAL_DURATION <= 60);
  assert.equal(SCENES.length, 7);
});

test('scenes are strictly contiguous from 0 to TOTAL_DURATION without gaps', () => {
  assert.equal(SCENES[0].startSec, 0);
  for (let i = 0; i < SCENES.length; i += 1) {
    assert.equal(SCENES[i].number, i + 1);
    assert.ok(SCENES[i].endSec > SCENES[i].startSec);
    if (i > 0) {
      assert.equal(SCENES[i].startSec, SCENES[i - 1].endSec);
    }
  }
  assert.equal(SCENES[SCENES.length - 1].endSec, TOTAL_DURATION);
});

test('getSceneAtTime and getSceneProgress resolve exact boundaries', () => {
  assert.equal(getSceneAtTime(0).id, 'scene-1');
  assert.equal(getSceneAtTime(7.99).id, 'scene-1');
  assert.equal(getSceneAtTime(8).id, 'scene-2');
  assert.equal(getSceneAtTime(16).id, 'scene-3');
  assert.equal(getSceneAtTime(23).id, 'scene-4');
  assert.equal(getSceneAtTime(32).id, 'scene-5');
  assert.equal(getSceneAtTime(39).id, 'scene-6');
  assert.equal(getSceneAtTime(46).id, 'scene-7');
  assert.equal(getSceneAtTime(TOTAL_DURATION).id, 'scene-7');

  assert.equal(getSceneProgress(0), 0);
  assert.equal(getSceneProgress(4), 0.5);
  assert.equal(getSceneProgress(TOTAL_DURATION), 1);
});

test('required copy and official reference assets are preserved verbatim', () => {
  assert.equal(SCENES[0].headline, 'VEMU INSTITUTE OF TECHNOLOGY');
  assert.equal(SCENES[1].headline, 'Everything a student needs, right on campus.');
  assert.equal(SCENES[2].headline, 'INTRODUCING CAMPUSMART');
  assert.equal(SCENES[2].subtitle, 'Your Campus. Your Marketplace.');
  assert.equal(SCENES[3].headline, 'BUY SMART. SELL EASY.');
  assert.equal(SCENES[4].headline, 'EXCHANGE MORE. SHARE MORE.');
  assert.equal(SCENES[6].headline, 'CAMPUSMART');
  assert.equal(SCENES[6].subtitle, 'BUY SMART. SELL EASY. SHARE MORE.');

  assert.equal(
    BRAND_ASSETS.campusPhoto,
    '/assets/aistudio/Screenshot_2026-11-15_204909_328cd7ff.png',
  );
  assert.equal(
    BRAND_ASSETS.officialEmblem,
    '/assets/aistudio/Screenshot_2026-11-15_205309_ebc4847c.png',
  );
  assert.equal(
    BRAND_ASSETS.officialBranding,
    '/assets/aistudio/Screenshot_2026-11-15_205327_bfd783fa.png',
  );
});

test('math and formatting helpers handle edge values cleanly', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(1.5), 1);
  assert.equal(clamp01(Number.NaN), 0);
  assert.equal(interpolateRange(5, 0, 10, (x) => x), 0.5);
  assert.equal(formatTimecode(0), '00:00.0');
  assert.equal(formatTimecode(16.4), '00:16.4');
  assert.equal(formatTimecode(54), '00:54.0');
});

test('marketplace catalog covers all 6 required student categories and keeps prices in 20–100 range', () => {
  const categories = new Set(MARKETPLACE_ITEMS.map((i) => i.category));
  assert.equal(categories.size, 6);
  assert.equal(MARKETPLACE_ITEMS.length, 12);
  for (const item of MARKETPLACE_ITEMS) {
    assert.ok(
      item.priceInr >= 20 && item.priceInr <= 100,
      `${item.title} price ${item.priceInr} out of 20-100`,
    );
  }
  assert.equal(filterMarketplaceItems(MARKETPLACE_ITEMS, 'Lab Aprons', 'All', '').length, 2);
  assert.equal(filterMarketplaceItems(MARKETPLACE_ITEMS, 'All', 'Donate', '').length, 2);
  assert.equal(filterMarketplaceItems(MARKETPLACE_ITEMS, 'All', 'All', 'casio').length, 1);
});

test('cart total, phone normalization, UPI URI, and campus order validation work cleanly', () => {
  const selected = MARKETPLACE_ITEMS.slice(0, 2);
  assert.equal(calculateCartTotal(selected), 110);
  assert.equal(normalizeIndianPhone('+91 98765-43210'), '9876543210');

  const upi = buildUpiPaymentUri({ amountInr: 95, orderNote: 'VEMU Order 4082' });
  assert.ok(upi.startsWith('upi://pay?pa=campusmart.vemu%40upi'));
  assert.ok(upi.includes('am=95'));

  const missingPhone = validateAndCreateOrder({
    studentName: 'Lokesh Babu',
    rollNumber: '234M1A0542',
    phoneNumber: '1234',
    paymentMethod: 'UPI QR Code',
    pickupSpot: CAMPUS_PICKUP_SPOTS[0],
    timeSlot: PICKUP_TIME_SLOTS[0],
    items: selected,
  });
  assert.equal(missingPhone.ok, false);

  const valid = validateAndCreateOrder({
    studentName: 'Lokesh Babu',
    rollNumber: '234m1a0542',
    phoneNumber: '+91 98765 43210',
    paymentMethod: 'UPI QR Code',
    pickupSpot: CAMPUS_PICKUP_SPOTS[0],
    timeSlot: PICKUP_TIME_SLOTS[1],
    items: selected,
    orderNumberSeed: 4082,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.order.orderId, 'VEMU-4082');
    assert.equal(valid.order.rollNumber, '234M1A0542');
    assert.equal(valid.order.phoneNumber, '9876543210');
    assert.equal(valid.order.paymentMethod, 'UPI QR Code');
    assert.equal(valid.order.totalInr, 110);
  }
});

test('student registration validates roll number, phone, and payment UPI number or UPI ID', () => {
  assert.equal(validateUpiIdentifier('9876543210').ok, true);
  assert.equal(validateUpiIdentifier('lokesh.vemu@ybl').ok, true);
  assert.equal(validateUpiIdentifier('bad-upi').ok, false);

  const badUpi = validateAndRegisterStudent({
    fullName: 'Lokesh Babu',
    rollNumber: '234M1A0542',
    phoneNumber: '9876543210',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[2],
    upiNumber: '123',
  });
  assert.equal(badUpi.ok, false);

  const good = validateAndRegisterStudent({
    fullName: 'Lokesh Babu',
    rollNumber: '234m1a0542',
    phoneNumber: '9876543210',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[2],
    upiNumber: '9876543210@ybl',
  });
  assert.equal(good.ok, true);
  if (good.ok) {
    assert.equal(good.profile.rollNumber, '234M1A0542');
    assert.equal(good.profile.upiNumber, '9876543210@ybl');
  }

  const optionalBlankUpi = validateAndRegisterStudent({
    fullName: 'Ananya Reddy',
    rollNumber: '234m1a0511',
    phoneNumber: '9876543211',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[1],
    upiNumber: '   ',
  });
  assert.equal(optionalBlankUpi.ok, true);
  if (optionalBlankUpi.ok) {
    assert.equal(optionalBlankUpi.profile.upiNumber, '');
    const idMetaNoUpi = buildStudentIdCardPayload(
      optionalBlankUpi.profile,
      'https://vemu.campusmart.test',
    );
    assert.equal(idMetaNoUpi.qrPayload.includes('upi='), false);
    const idSmsNoUpi = buildIdCardSmsMessage(optionalBlankUpi.profile);
    assert.equal(idSmsNoUpi.includes('UPI:'), false);
  }
});

test('sell listing validates ₹20–₹100 price bounds, seller phone, and Payment UPI', () => {
  const tooHigh = validateAndCreateListing({
    title: 'Engineering Physics Lab Manual',
    category: 'Engineering Books',
    mode: 'Buy',
    priceInr: 250,
    department: 'CSE · 3rd Year',
    condition: ITEM_CONDITIONS[1],
    seller: 'Lokesh Babu',
    pickupSpot: CAMPUS_PICKUP_SPOTS[1],
    sellerPhone: '9876543210',
    sellerUpiNumber: '9876543210@ybl',
  });
  assert.equal(tooHigh.ok, false);

  const tooLow = validateAndCreateListing({
    title: 'Engineering Physics Lab Manual',
    category: 'Engineering Books',
    mode: 'Buy',
    priceInr: 15,
    department: 'CSE · 3rd Year',
    condition: ITEM_CONDITIONS[1],
    seller: 'Lokesh Babu',
    pickupSpot: CAMPUS_PICKUP_SPOTS[1],
    sellerPhone: '9876543210',
    sellerUpiNumber: '9876543210@ybl',
  });
  assert.equal(tooLow.ok, false);

  const valid = validateAndCreateListing({
    title: 'Engineering Physics Lab Manual',
    category: 'Engineering Books',
    mode: 'Buy',
    priceInr: 25,
    department: 'CSE · 3rd Year',
    condition: ITEM_CONDITIONS[1],
    seller: 'Lokesh Babu',
    pickupSpot: CAMPUS_PICKUP_SPOTS[1],
    sellerPhone: '+91 98765 43210',
    sellerUpiNumber: '9876543210@ybl',
    idSeed: 'test1',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.item.id, 'user-item-test1');
    assert.equal(valid.item.priceInr, 25);
    assert.equal(valid.item.sellerPhone, '9876543210');
    assert.equal(valid.item.sellerUpiNumber, '9876543210@ybl');
    assert.equal(valid.item.isUserListing, true);
  }
});

test('campus pickup points include all 7 VEMU blocks, cafeteria, and hostels', () => {
  assert.deepEqual(CAMPUS_PICKUP_SPOTS, [
    'H&S Department Block 1',
    'ECE & EEE Department Block 2',
    'CSE Department Block 4',
    'Pharmacy Block 9',
    'Cafeteria',
    'Near Boys Hostel',
    'Near Girls Hostel',
  ]);
  for (const item of MARKETPLACE_ITEMS) {
    assert.ok(
      CAMPUS_PICKUP_SPOTS.includes(item.pickupSpot),
      `${item.title} pickupSpot "${item.pickupSpot}" missing from CAMPUS_PICKUP_SPOTS`,
    );
  }
});

test('college events keep pass prices in ₹20–₹100 and issue verified student passes', () => {
  assert.equal(VEMU_COLLEGE_EVENTS.length, 6);
  for (const evt of VEMU_COLLEGE_EVENTS) {
    assert.ok(evt.passPriceInr >= 20 && evt.passPriceInr <= 100);
    assert.ok(CAMPUS_PICKUP_SPOTS.includes(evt.venue));
  }

  const badUpi = validateAndIssueEventPass({
    event: VEMU_COLLEGE_EVENTS[0],
    studentName: 'Lokesh Babu',
    rollNumber: '234M1A0542',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[2],
    phoneNumber: '9876543210',
    upiNumber: 'invalid',
    paymentMethod: 'UPI QR Code',
  });
  assert.equal(badUpi.ok, false);

  const valid = validateAndIssueEventPass({
    event: VEMU_COLLEGE_EVENTS[0],
    studentName: 'Lokesh Babu',
    rollNumber: '234m1a0542',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[2],
    phoneNumber: '+91 98765 43210',
    upiNumber: '9876543210@ybl',
    paymentMethod: 'UPI QR Code',
    passCodeSeed: 4821,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.pass.passId, 'VEMU-PASS-4821');
    assert.equal(valid.pass.rollNumber, '234M1A0542');
    assert.equal(valid.pass.upiNumber, '9876543210@ybl');
    assert.ok(valid.pass.qrPayload.startsWith('https://'));
    assert.ok(valid.pass.qrPayload.includes('VEMU-PASS-4821'));
    const parsedPass = parseQrVerificationSearch(new URL(valid.pass.qrPayload).search);
    assert.equal(parsedPass?.type, 'pass');
    if (parsedPass?.type === 'pass') {
      assert.equal(parsedPass.passId, 'VEMU-PASS-4821');
      assert.equal(parsedPass.rollNumber, '234M1A0542');
    }

    const duplicate = validateAndIssueEventPass({
      event: VEMU_COLLEGE_EVENTS[0],
      studentName: 'Lokesh Babu',
      rollNumber: '234M1A0542',
      department: VEMU_DEPARTMENTS[0],
      yearOfStudy: STUDY_YEARS[2],
      phoneNumber: '9876543210',
      upiNumber: '9876543210@ybl',
      paymentMethod: 'UPI QR Code',
      existingPasses: [valid.pass],
    });
    assert.equal(duplicate.ok, false);
  }

  const passWithoutUpi = validateAndIssueEventPass({
    event: VEMU_COLLEGE_EVENTS[1],
    studentName: 'Kiran Kumar',
    rollNumber: '234M1A0419',
    department: VEMU_DEPARTMENTS[1],
    yearOfStudy: STUDY_YEARS[1],
    phoneNumber: '9876543212',
    upiNumber: '',
    paymentMethod: 'Pay at Event Desk',
    passCodeSeed: 1209,
  });
  assert.equal(passWithoutUpi.ok, true);
  if (passWithoutUpi.ok) {
    assert.equal(passWithoutUpi.pass.upiNumber, '');
  }
});

test('add college event validates ₹20–₹100 pass price, seats, phone, and Payment UPI', () => {
  const badPrice = validateAndCreateCollegeEvent({
    title: 'AI & Prompt Engineering Bootcamp',
    category: 'Workshop',
    venue: CAMPUS_PICKUP_SPOTS[2],
    schedule: 'Mon · 2:00 PM – 5:00 PM',
    organizer: 'VEMU AI Club',
    passPriceInr: 150,
    spotsAvailable: 80,
    organizerPhone: '9876543210',
    organizerUpiNumber: '9876543210@ybl',
  });
  assert.equal(badPrice.ok, false);

  const valid = validateAndCreateCollegeEvent({
    title: 'AI & Prompt Engineering Bootcamp',
    category: 'Workshop',
    venue: CAMPUS_PICKUP_SPOTS[2],
    schedule: 'Mon · 2:00 PM – 5:00 PM',
    organizer: 'VEMU AI Club',
    passPriceInr: 60,
    spotsAvailable: 80,
    organizerPhone: '+91 98765 43210',
    organizerUpiNumber: '9876543210@ybl',
    idSeed: 'ai1',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.event.id, 'custom-event-ai1');
    assert.equal(valid.event.passPriceInr, 60);
    assert.equal(valid.event.organizerPhone, '9876543210');
    assert.equal(valid.event.organizerUpiNumber, '9876543210@ybl');
    assert.equal(valid.event.isCustomEvent, true);
  }
});

test('student ID card payload builds deterministic card ID and QR data with blood group and campus stay', () => {
  const res = validateAndRegisterStudent({
    fullName: 'Lokesh Babu',
    rollNumber: '234m1a0542',
    phoneNumber: '+91 98765 43210',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[2],
    upiNumber: '9876543210@ybl',
    bloodGroup: BLOOD_GROUPS[0],
    campusStay: 'Boys Hostel',
    passoutYear: '2028',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.profile.bloodGroup, 'O+');
    assert.equal(res.profile.campusStay, 'Boys Hostel');
    assert.equal(res.profile.passoutYear, '2028');
    const idMeta = buildStudentIdCardPayload(res.profile, 'https://vemu.campusmart.test');
    assert.equal(idMeta.cardId, 'VEMU-ID-234M1A0542');
    assert.equal(idMeta.academicValidity, '2025–2027');
    assert.ok(idMeta.qrPayload.startsWith('https://vemu.campusmart.test/?verify=id'));

    const parsedId = parseQrVerificationSearch(new URL(idMeta.qrPayload).search);
    assert.equal(parsedId?.type, 'id');
    if (parsedId?.type === 'id') {
      assert.equal(parsedId.cardId, 'VEMU-ID-234M1A0542');
      assert.equal(parsedId.rollNumber, '234M1A0542');
      assert.equal(parsedId.fullName, 'Lokesh Babu');
      assert.equal(parsedId.upiNumber, '9876543210@ybl');
      assert.equal(parsedId.bloodGroup, 'O+');
      assert.equal(parsedId.campusStay, 'Boys Hostel');
      assert.equal(parsedId.passoutYear, '2028');
    }
  }
});

test('registration supports Day Scholar, Hostel, Own Transport and years to passout helpers', () => {
  assert.ok(CAMPUS_STAY_OPTIONS.includes('Day Scholar'));
  assert.ok(CAMPUS_STAY_OPTIONS.includes('Hostel'));
  assert.ok(CAMPUS_STAY_OPTIONS.includes('Own Transport'));
  assert.ok(PASSOUT_YEARS.includes('2026') && PASSOUT_YEARS.includes('2030'));
  assert.equal(suggestPassoutYear('1st Year', 2026), '2030');
  assert.equal(suggestPassoutYear('3rd Year', 2026), '2028');
  assert.equal(getYearsToPassoutLabel('2026', 2026), 'Passout year');
  assert.equal(getYearsToPassoutLabel('2027', 2026), '1 year to passout');
  assert.equal(getYearsToPassoutLabel('2029', 2026), '3 years to passout');
  assert.equal(getYearsToPassoutLabel('2026–2031', 2026), '5 years to passout');
  assert.equal(suggestPassoutRange('1st Year', 2026), '2026–2030');
  assert.equal(suggestPassoutRange('3rd Year', 2026), '2024–2028');
  assert.equal(formatPassoutRange('2026', '2031'), '2026–2031');
  assert.deepEqual(parsePassoutRange('2026–2031', '1st Year', 2026), {
    startYear: '2026',
    endYear: '2031',
  });

  const ownTransportSignup = validateStudentAccountSignup({
    fullName: 'Ravi Kumar',
    rollNumber: '234M1A0555',
    phoneNumber: '9876543211',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[1],
    passoutYear: '2026–2031',
    campusStay: 'Own Transport',
    upiNumber: '',
    password: 'password123',
    confirmPassword: 'password123',
  });
  assert.equal(ownTransportSignup.ok, true);
  if (ownTransportSignup.ok) {
    assert.equal(ownTransportSignup.profile.campusStay, 'Own Transport');
    assert.equal(ownTransportSignup.profile.passoutYear, '2026–2031');
    const idMeta = buildStudentIdCardPayload(ownTransportSignup.profile, 'https://vemu.campusmart.test');
    assert.equal(idMeta.academicValidity, '2026–2031');
    const parsedId = parseQrVerificationSearch(new URL(idMeta.qrPayload).search);
    assert.equal(parsedId?.type, 'id');
    if (parsedId?.type === 'id') {
      assert.equal(parsedId.passoutYear, '2026–2031');
      assert.equal(parsedId.academicValidity, '2026–2031');
    }
  }

  const badPassout = validateAndRegisterStudent({
    fullName: 'Ravi Kumar',
    rollNumber: '234M1A0555',
    phoneNumber: '9876543211',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[1],
    passoutYear: '1999',
  });
  assert.equal(badPassout.ok, false);

  const invertedRange = validateAndRegisterStudent({
    fullName: 'Ravi Kumar',
    rollNumber: '234M1A0555',
    phoneNumber: '9876543211',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[1],
    passoutYear: '2031–2026',
  });
  assert.equal(invertedRange.ok, false);
});

test('mobile SMS linking and sms: deep-link builders format +91 numbers and receipts cleanly', () => {
  const smsHref = buildSmsUri('+91 98765 43210', 'VEMU Order #VEMU-4082 confirmed');
  assert.ok(smsHref.startsWith('sms:+919876543210?body='));
  assert.ok(decodeURIComponent(smsHref).includes('VEMU-4082'));

  const waHref = buildWhatsAppUri('+91 98765 43210', 'Hello from VEMU CampusMart');
  assert.ok(waHref.startsWith('https://wa.me/919876543210?text='));
  assert.ok(decodeURIComponent(waHref).includes('CampusMart'));

  const telHref = buildTelUri('+91 98765 43210');
  assert.equal(telHref, 'tel:+919876543210');

  const studentRes = validateAndRegisterStudent({
    fullName: 'Lokesh Babu',
    rollNumber: '234M1A0542',
    phoneNumber: '9876543210',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[2],
    upiNumber: '9876543210@ybl',
    smsAlertsEnabled: true,
  });
  assert.equal(studentRes.ok, true);
  if (studentRes.ok) {
    assert.equal(studentRes.profile.smsAlertsEnabled, true);
    const idSms = buildIdCardSmsMessage(studentRes.profile, 'https://vemu.campusmart.test/?verify=id');
    assert.ok(idSms.includes('VEMU-ID-234M1A0542'));
    assert.ok(idSms.includes('https://vemu.campusmart.test/?verify=id'));
  }

  const orderRes = validateAndCreateOrder({
    studentName: 'Lokesh Babu',
    rollNumber: '234M1A0542',
    phoneNumber: '9876543210',
    paymentMethod: 'UPI QR Code',
    pickupSpot: CAMPUS_PICKUP_SPOTS[2],
    timeSlot: PICKUP_TIME_SLOTS[0],
    items: [MARKETPLACE_ITEMS[0]],
    orderNumberSeed: 5120,
  });
  assert.equal(orderRes.ok, true);
  if (orderRes.ok) {
    const orderSms = buildOrderSmsMessage(orderRes.order);
    assert.ok(orderSms.includes('#VEMU-5120'));
    assert.ok(orderSms.includes('CSE Department Block 4'));
  }

  const passRes = validateAndIssueEventPass({
    event: VEMU_COLLEGE_EVENTS[0],
    studentName: 'Lokesh Babu',
    rollNumber: '234M1A0542',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[2],
    phoneNumber: '9876543210',
    upiNumber: '9876543210@ybl',
    paymentMethod: 'UPI QR Code',
    passCodeSeed: 9011,
  });
  assert.equal(passRes.ok, true);
  if (passRes.ok) {
    const passSms = buildEventPassSmsMessage(passRes.pass);
    assert.ok(passSms.includes('VEMU-PASS-9011'));
    assert.ok(passSms.includes('VEMU TechFest'));
  }

  const sellerSms = buildSellerListingSmsMessage(MARKETPLACE_ITEMS[0]);
  assert.ok(sellerSms.includes(MARKETPLACE_ITEMS[0].seller));
  assert.ok(sellerSms.includes(MARKETPLACE_ITEMS[0].pickupSpot));
});

test('mobile app platform detection and Android/iOS install link helpers work accurately', () => {
  assert.equal(
    detectMobilePlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile'),
    'android',
  );
  assert.equal(
    detectMobilePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1'),
    'ios',
  );
  assert.equal(
    detectMobilePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', 5),
    'ios',
  );
  assert.equal(
    detectMobilePlatform('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0', 0),
    'desktop',
  );

  const shareUrl = buildMobileAppShareUrl('https://campusmart.vemu.edu.in/');
  assert.equal(shareUrl, 'https://campusmart.vemu.edu.in/');
  assert.equal(buildMobileAppShareUrl(''), 'https://campusmart-vemu.app/');

  const installSms = buildMobileInstallSmsMessage(shareUrl);
  assert.ok(installSms.includes('Android'));
  assert.ok(installSms.includes('iPhone'));
  assert.ok(installSms.includes(shareUrl));

  assert.equal(resolvePhoneLinkUrl('http://localhost:3000'), DEV_APP_URL);
  assert.equal(
    resolvePhoneLinkUrl('https://ais-dev-yuxsmso3awe35yaz3i4u35-526674237029.asia-east1.run.app'),
    DEV_APP_URL,
  );
  assert.equal(
    resolvePhoneLinkUrl('https://ais-pre-yuxsmso3awe35yaz3i4u35-526674237029.asia-east1.run.app'),
    PUBLIC_SHARED_APP_URL,
  );
  assert.equal(
    resolvePhoneLinkUrl('https://campusmart.vemu.edu.in'),
    'https://campusmart.vemu.edu.in/',
  );
  assert.equal(isDevPreviewOrigin(DEV_APP_URL), true);
  assert.equal(isDevPreviewOrigin(PUBLIC_SHARED_APP_URL), false);
});

test('SMSTO QR payload compacts long ID verification SMS and Web SMS launcher URL parses cleanly', () => {
  const longMsg =
    'VEMU Student ID VEMU-ID-254MA33090: lokesh babu (254MA33090) · AI & ML 2nd Year. UPI: 8790943410@ibl. Verify: https://ais-dev-example.run.app/?verify=id&card=VEMU-ID-254MA33090&roll=254MA33090';
  const compact = compactSmsMessageForQr(longMsg);
  assert.ok(!compact.includes('https://'));
  assert.ok(compact.includes('VEMU-ID-254MA33090'));

  const qrPayload = buildSmsQrPayload('8790943410', longMsg, 'https://campusmart-vemu.app');
  assert.ok(qrPayload.startsWith('https://campusmart-vemu.app/?verify=sms'));
  assert.ok(qrPayload.length < 300);

  const webLaunchUrl = buildWebSmsLaunchUrl('8790943410', longMsg, 'https://campusmart-vemu.app');
  const parsed = parseQrVerificationSearch(new URL(webLaunchUrl).search);
  assert.equal(parsed?.type, 'sms');
  if (parsed?.type === 'sms') {
    assert.equal(parsed.phoneNumber, '8790943410');
    assert.ok(parsed.message.includes('VEMU-ID-254MA33090'));
  }
});

test('marketplace block filter, saved filter, price sorting, and order handover PIN work accurately', () => {
  const cafeteriaItems = filterMarketplaceItems(
    MARKETPLACE_ITEMS,
    'All',
    'All',
    '',
    'Cafeteria',
  );
  assert.ok(cafeteriaItems.length > 0);
  assert.ok(cafeteriaItems.every((i) => i.pickupSpot === 'Cafeteria'));

  const savedOnly = filterMarketplaceItems(
    MARKETPLACE_ITEMS,
    'All',
    'All',
    '',
    'All',
    [MARKETPLACE_ITEMS[0].id],
  );
  assert.equal(savedOnly.length, 1);
  assert.equal(savedOnly[0].id, MARKETPLACE_ITEMS[0].id);

  const asc = sortMarketplaceItems(MARKETPLACE_ITEMS, 'price-asc');
  const desc = sortMarketplaceItems(MARKETPLACE_ITEMS, 'price-desc');
  assert.ok(asc[0].priceInr <= asc[asc.length - 1].priceInr);
  assert.ok(desc[0].priceInr >= desc[desc.length - 1].priceInr);

  const orderRes = validateAndCreateOrder({
    studentName: 'Lokesh Babu',
    rollNumber: '254MA33090',
    phoneNumber: '8790943410',
    paymentMethod: 'Cash on Pickup',
    pickupSpot: CAMPUS_PICKUP_SPOTS[2],
    timeSlot: PICKUP_TIME_SLOTS[1],
    items: [MARKETPLACE_ITEMS[0]],
    orderNumberSeed: 1204,
    pickupPinSeed: 7392,
  });
  assert.equal(orderRes.ok, true);
  if (orderRes.ok) {
    assert.equal(orderRes.order.pickupPin, '7392');
    assert.ok(buildOrderSmsMessage(orderRes.order).includes('Pickup PIN: 7392'));
  }
});

test('Campus Hub item requests and lost & found posts validate bounds and build SMS messages', () => {
  const badBudget = validateAndCreateItemRequest({
    title: 'Mini Drafter',
    category: 'Drafters & Drawing Tools',
    maxBudgetInr: 250,
    pickupSpot: CAMPUS_PICKUP_SPOTS[0],
    requesterName: 'Lokesh Babu',
    requesterPhone: '8790943410',
    department: 'AI & ML · 2nd Year',
  });
  assert.equal(badBudget.ok, false);

  const reqRes = validateAndCreateItemRequest({
    title: 'Mini Drafter & Sheet Tube',
    category: 'Drafters & Drawing Tools',
    maxBudgetInr: 80,
    pickupSpot: CAMPUS_PICKUP_SPOTS[2],
    requesterName: 'Lokesh Babu',
    requesterPhone: '+91 87909 43410',
    department: 'AI & ML · 2nd Year',
    idSeed: 'r1',
  });
  assert.equal(reqRes.ok, true);
  if (reqRes.ok) {
    assert.equal(reqRes.request.id, 'req-r1');
    assert.equal(reqRes.request.status, 'Open');
    assert.ok(buildRequestFulfillSmsMessage(reqRes.request).includes('Mini Drafter'));
  }

  const lfRes = validateAndCreateLostFoundPost({
    kind: 'Found',
    itemName: 'Casio fx-991ES Calculator',
    locationSpot: CAMPUS_PICKUP_SPOTS[4],
    description: 'Black cover found near billing counter at 1:30 PM',
    reporterName: 'Ananya',
    reporterPhone: '9876543210',
    idSeed: 'lf1',
  });
  assert.equal(lfRes.ok, true);
  if (lfRes.ok) {
    assert.equal(lfRes.post.kind, 'Found');
    assert.equal(lfRes.post.resolved, false);
    assert.ok(buildLostFoundSmsMessage(lfRes.post).includes('claim'));
  }
});

test('Campus Hub study notes validate subject code, summary, and safe https URLs', () => {
  const badUrl = validateAndCreateStudyNote({
    title: 'DBMS Unit 1 Notes',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[1],
    subjectCode: 'cs301',
    summary: 'Normalization, ER diagrams, and SQL joins summary.',
    resourceUrl: 'javascript:alert(1)',
    authorName: 'Lokesh',
  });
  assert.equal(badUrl.ok, false);

  const okNote = validateAndCreateStudyNote({
    title: 'DBMS Unit 1–5 Question Bank',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[1],
    subjectCode: 'r23-cs301',
    summary: 'Complete normalization solved problems and mid-exam 10M questions.',
    resourceUrl: 'https://drive.google.com/file/d/example',
    authorName: 'Lokesh Babu',
    idSeed: 'n1',
  });
  assert.equal(okNote.ok, true);
  if (okNote.ok) {
    assert.equal(okNote.note.subjectCode, 'R23-CS301');
    assert.equal(okNote.note.id, 'note-n1');
  }
});

test('price tier filtering and make-offer validation keep ₹20–₹100 campus rules', () => {
  const budgetItems = filterMarketplaceItems(
    MARKETPLACE_ITEMS,
    'All',
    'All',
    '',
    'All',
    undefined,
    '20-40',
  );
  assert.ok(budgetItems.length > 0);
  assert.ok(budgetItems.every((i) => i.priceInr >= 20 && i.priceInr <= 40));

  const midItems = filterMarketplaceItems(
    MARKETPLACE_ITEMS,
    'All',
    'All',
    '',
    'All',
    undefined,
    '41-70',
  );
  assert.ok(midItems.every((i) => i.priceInr >= 41 && i.priceInr <= 70));

  assert.equal(validateOfferPrice(15, 75).ok, false);
  assert.equal(validateOfferPrice(90, 75).ok, false);
  const validOffer = validateOfferPrice(60, 75);
  assert.equal(validOffer.ok, true);

  const offerSms = buildOfferSmsMessage(MARKETPLACE_ITEMS[0], 60, 'Lokesh');
  assert.ok(offerSms.includes('₹60'));
  assert.ok(offerSms.includes('listed ₹75'));
  assert.ok(offerSms.includes('Lokesh'));
});

test('VEMU block directory covers all 7 pickup spots and 75% attendance calculator computes exact margins', () => {
  assert.equal(VEMU_BLOCK_DIRECTORY.length, CAMPUS_PICKUP_SPOTS.length);
  for (const entry of VEMU_BLOCK_DIRECTORY) {
    assert.ok(CAMPUS_PICKUP_SPOTS.includes(entry.spot));
    assert.ok(entry.landmark.length > 4);
    assert.ok(entry.peakWindow.length > 4);
  }

  // 80/100 => 80% safe; can miss 6 classes and still be at 80/106 = 75.47% (80/107 = 74.76%)
  const safe = calculateAttendanceMargin(80, 100);
  assert.equal(safe.status, 'safe');
  assert.equal(safe.percentage, 80);
  assert.equal(safe.canSkipSafely, 6);
  assert.equal(safe.classesNeededFor75, 0);

  // 70/100 => 70% borderline; needs 20 straight classes -> 90/120 = 75%
  const borderline = calculateAttendanceMargin(70, 100);
  assert.equal(borderline.status, 'borderline');
  assert.equal(borderline.classesNeededFor75, 20);
  assert.equal(borderline.canSkipSafely, 0);

  // 0/0 edge case
  const empty = calculateAttendanceMargin(0, 0);
  assert.equal(empty.status, 'safe');
  assert.equal(empty.percentage, 100);
});

test('order history dashboard calculates purchases and sales stats and filters cleanly', () => {
  // Empty states
  const emptyStats = calculateOrderHistoryStats([], []);
  assert.equal(emptyStats.totalPurchases, 0);
  assert.equal(emptyStats.totalSpentInr, 0);
  assert.equal(emptyStats.pendingPurchases, 0);
  assert.equal(emptyStats.completedPurchases, 0);
  assert.equal(emptyStats.totalListings, 0);
  assert.equal(emptyStats.totalSalesValueInr, 0);

  // Sample listing and orders
  const sampleListing: (typeof MARKETPLACE_ITEMS)[0] = {
    id: 'user-item-alpha',
    title: 'Fluid Mechanics Lab Manual & Apron',
    category: 'Lab Aprons',
    mode: 'Buy',
    priceInr: 60,
    originalPriceInr: 360,
    department: 'MECH · 2nd Year',
    condition: 'Like New',
    seller: 'Lokesh Babu',
    pickupSpot: 'H&S Department Block 1',
    sellerPhone: '8790943410',
    sellerUpiNumber: '8790943410@ibl',
    isUserListing: true,
  };

  const sampleOrder1: import('./timeline').CampusOrder = {
    orderId: 'VEMU-1001',
    studentName: 'Lokesh Babu',
    rollNumber: '254MA33090',
    phoneNumber: '8790943410',
    paymentMethod: 'UPI QR Code',
    pickupSpot: 'Cafeteria',
    timeSlot: 'Lunch Break · 1:15 PM',
    items: [MARKETPLACE_ITEMS[0]], // ₹75
    totalInr: 75,
    createdAt: new Date().toISOString(),
    pickupPin: '4082',
    status: 'Ready for Pickup',
  };

  const sampleOrder2: import('./timeline').CampusOrder = {
    orderId: 'VEMU-1002',
    studentName: 'Harika N.',
    rollNumber: '234M1A0512',
    phoneNumber: '9876543210',
    paymentMethod: 'Cash on Pickup',
    pickupSpot: 'CSE Department Block 4',
    timeSlot: 'Morning Break · 11:15 AM',
    items: [sampleListing], // ₹60
    totalInr: 60,
    createdAt: new Date().toISOString(),
    pickupPin: '5219',
    status: 'Picked Up',
  };

  const stats = calculateOrderHistoryStats([sampleOrder1, sampleOrder2], [sampleListing]);
  assert.equal(stats.totalPurchases, 2);
  assert.equal(stats.totalSpentInr, 135);
  assert.equal(stats.pendingPurchases, 1);
  assert.equal(stats.completedPurchases, 1);
  assert.equal(stats.totalListings, 1);
  assert.equal(stats.totalSalesValueInr, 60);
  assert.equal(stats.completedSales, 1);
  assert.equal(stats.activeListings, 0);

  // Test getListingSaleStatus
  const statusCompleted = getListingSaleStatus(sampleListing, [sampleOrder2]);
  assert.equal(statusCompleted.status, 'Handover Complete');
  assert.equal(statusCompleted.matchedOrder?.orderId, 'VEMU-1002');

  const unboughtListing: (typeof MARKETPLACE_ITEMS)[0] = {
    ...sampleListing,
    id: 'user-item-beta',
    title: 'Omega Drafter Kit',
  };
  const statusActive = getListingSaleStatus(unboughtListing, [sampleOrder2]);
  assert.equal(statusActive.status, 'Live in Marketplace');

  // Test filterOrdersForHistory
  const filteredById = filterOrdersForHistory([sampleOrder1, sampleOrder2], '1001', 'All');
  assert.equal(filteredById.length, 1);
  assert.equal(filteredById[0].orderId, 'VEMU-1001');

  const filteredByStatus = filterOrdersForHistory([sampleOrder1, sampleOrder2], '', 'Picked Up');
  assert.equal(filteredByStatus.length, 1);
  assert.equal(filteredByStatus[0].orderId, 'VEMU-1002');

  const filteredByQueryTitle = filterOrdersForHistory([sampleOrder1, sampleOrder2], 'Fluid', 'All');
  assert.equal(filteredByQueryTitle.length, 1);
  assert.equal(filteredByQueryTitle[0].orderId, 'VEMU-1002');
});

test('campus map blocks match all official pickup spots and coordinates are bounded', () => {
  assert.equal(CAMPUS_MAP_BLOCKS.length, 7);
  for (const block of CAMPUS_MAP_BLOCKS) {
    assert.ok(block.xPercent >= 0 && block.xPercent <= 100);
    assert.ok(block.yPercent >= 0 && block.yPercent <= 100);
    assert.ok(block.widthPercent > 0 && block.heightPercent > 0);
    assert.ok(block.safeHandoverTip.length > 10);
    assert.ok(block.departments.length > 0);
  }
  const cseBlock = getMapBlockByPickupSpot('CSE Department Block 4');
  assert.ok(cseBlock);
  assert.equal(cseBlock?.code, 'BLK-04');
  assert.ok(cseBlock?.departments.includes('CSE'));

  const adminBlock = getMapBlockByPickupSpot('Block 1 Reception Desk');
  assert.ok(adminBlock);
  assert.equal(adminBlock?.code, 'BLK-01');

  for (const block of CAMPUS_MAP_BLOCKS) {
    const mapped = resolveMarketplacePickupSpot(block.pickupSpot);
    assert.ok(
      CAMPUS_PICKUP_SPOTS.includes(mapped),
      `Map block "${block.pickupSpot}" mapped to unexpected pickup spot "${mapped}"`,
    );
  }
});

test('VEMU college bus routes cover all key origins and filter by query and stop', () => {
  assert.ok(VEMU_BUS_ROUTES.length >= 5);
  const tptRoutes = filterBusRoutes(VEMU_BUS_ROUTES, '', 'Tirupati');
  assert.ok(tptRoutes.length >= 2);
  for (const r of tptRoutes) {
    assert.equal(r.origin, 'Tirupati');
  }

  const alipiriSearch = filterBusRoutes(VEMU_BUS_ROUTES, 'Alipiri', 'All');
  assert.equal(alipiriSearch.length, 1);
  assert.equal(alipiriSearch[0].routeNumber, 'Route 1');

  const palamanerSearch = filterBusRoutes(VEMU_BUS_ROUTES, 'Bangarupalem', 'All');
  assert.equal(palamanerSearch.length, 1);
  assert.equal(palamanerSearch[0].origin, 'Palamaner');
});

test('commute share validation enforces VEMU roll number, destination, and ₹20–₹100 share bounds', () => {
  const invalidName = validateAndCreateCommuteShare({
    studentName: 'L',
    rollNumber: '234M1A0542',
    phoneNumber: '9876543210',
    tripType: 'To Campus',
    destination: 'Pakala Station',
    departureTime: 'Friday 4:45 PM',
    seatsAvailable: 2,
    estimatedShareInr: 30,
  });
  assert.equal(invalidName.ok, false);

  const invalidRoll = validateAndCreateCommuteShare({
    studentName: 'Lokesh',
    rollNumber: '123',
    phoneNumber: '9876543210',
    tripType: 'To Campus',
    destination: 'Pakala Station',
    departureTime: 'Friday 4:45 PM',
    seatsAvailable: 2,
    estimatedShareInr: 30,
  });
  assert.equal(invalidRoll.ok, false);

  const valid = validateAndCreateCommuteShare({
    studentName: 'Lokesh Babu',
    rollNumber: '234M1A0542',
    phoneNumber: '9876543210',
    tripType: 'From Campus',
    destination: 'Pakala Railway Junction',
    departureTime: 'Friday 4:45 PM',
    seatsAvailable: 3,
    estimatedShareInr: 15, // Below ₹20, should clamp to ₹20
    notes: 'Splitting 7-seater auto outside main gate',
    idSeed: 7712,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.post.id, 'VEMU-RIDE-7712');
    assert.equal(valid.post.estimatedShareInr, 20); // Clamped to min 20
    assert.equal(valid.post.seatsAvailable, 3);
    const sms = buildCommuteShareSmsMessage(valid.post);
    assert.ok(sms.includes('VEMU-RIDE-7712'));
    assert.ok(sms.includes('Pakala Railway Junction'));
    assert.ok(sms.includes('₹20/seat'));
  }
});

test('academic milestones provide verified exam schedules, essential kits, and emergency helplines', () => {
  assert.ok(VEMU_ACADEMIC_MILESTONES.length >= 4);
  const midExam = VEMU_ACADEMIC_MILESTONES.find((m) => m.id === 'mid-2-2026');
  assert.ok(midExam);
  assert.ok(midExam?.essentialKit.length >= 2);
  for (const item of midExam?.essentialKit ?? []) {
    assert.ok(item.estimatedInr >= 20 && item.estimatedInr <= 100);
    assert.ok(item.prefillHint.length > 5);
  }

  assert.ok(VEMU_EMERGENCY_CONTACTS.length >= 6);
  const security = VEMU_EMERGENCY_CONTACTS.find((c) => c.badge === 'Security');
  assert.ok(security);
  assert.ok(security?.phoneNumber.includes('8572'));
});

test('VEMU student login and account signup validators enforce roll number and password rules', () => {
  const badRoll = validateStudentLoginInput({ rollNumber: '12', password: 'password123' });
  assert.equal(badRoll.ok, false);

  const shortPass = validateStudentLoginInput({ rollNumber: '234M1A0542', password: '123' });
  assert.equal(shortPass.ok, false);

  const goodLogin = validateStudentLoginInput({ rollNumber: ' 234m1a0542 ', password: 'vemu2026' });
  assert.equal(goodLogin.ok, true);
  if (goodLogin.ok) {
    assert.equal(goodLogin.rollNumber, '234M1A0542');
  }

  const mismatchSignup = validateStudentAccountSignup({
    fullName: 'Lokesh Babu',
    rollNumber: '234M1A0542',
    phoneNumber: '9876543210',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[2],
    upiNumber: '9876543210@ybl',
    campusStay: CAMPUS_STAY_OPTIONS[0],
    password: 'secret123',
    confirmPassword: 'different123',
  });
  assert.equal(mismatchSignup.ok, false);

  const validSignup = validateStudentAccountSignup({
    fullName: 'Lokesh Babu',
    rollNumber: '234m1a0542',
    phoneNumber: '9876543210',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[2],
    upiNumber: '9876543210@ybl',
    campusStay: CAMPUS_STAY_OPTIONS[0],
    password: 'secret123',
    confirmPassword: 'secret123',
  });
  assert.equal(validSignup.ok, true);
  if (validSignup.ok) {
    assert.equal(validSignup.profile.rollNumber, '234M1A0542');
    assert.equal(validSignup.profile.upiNumber, '9876543210@ybl');
  }

  const signupWithoutUpi = validateStudentAccountSignup({
    fullName: 'Priya S',
    rollNumber: '234M1A0520',
    phoneNumber: '9876543219',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[2],
    upiNumber: '',
    campusStay: CAMPUS_STAY_OPTIONS[0],
    password: 'secret123',
    confirmPassword: 'secret123',
  });
  assert.equal(signupWithoutUpi.ok, true);
  if (signupWithoutUpi.ok) {
    assert.equal(signupWithoutUpi.profile.upiNumber, '');
  }
});

test('Play Store Digital Asset Links and Bubblewrap manifest command build cleanly', () => {
  assert.deepEqual(buildDigitalAssetLinks('', ''), []);
  assert.deepEqual(buildDigitalAssetLinks('invalid', 'AA:BB'), []);

  const validFp =
    'aa:bb:cc:dd:ee:ff:00:11:22:33:44:55:66:77:88:99:aa:bb:cc:dd:ee:ff:00:11:22:33:44:55:66:77:88:99';
  const links = buildDigitalAssetLinks('in.edu.vemu.campusmart', `${validFp}, bad-fp`);
  assert.equal(links.length, 1);
  assert.equal(links[0].target.package_name, 'in.edu.vemu.campusmart');
  assert.equal(links[0].target.sha256_cert_fingerprints.length, 1);
  assert.ok(links[0].target.sha256_cert_fingerprints[0].startsWith('AA:BB:CC'));

  const cmd = buildPlayStoreBubblewrapCommand('https://campusmart.vemu.edu.in/');
  assert.equal(
    cmd,
    'npx @bubblewrap/cli init --manifest https://campusmart.vemu.edu.in/manifest.webmanifest',
  );

  const twa = buildTwaManifestConfig('https://campusmart.vemu.edu.in/');
  assert.equal(twa.packageId, 'in.edu.vemu.campusmart');
  assert.equal(twa.host, 'campusmart.vemu.edu.in');
  assert.equal(twa.webManifestUrl, 'https://campusmart.vemu.edu.in/manifest.webmanifest');
  assert.equal(twa.shortcuts.length, 2);

  const cap = buildCapacitorAppConfig('https://campusmart.vemu.edu.in/');
  assert.equal(cap.appId, 'in.edu.vemu.campusmart');
  assert.equal(cap.webDir, 'dist');
  assert.equal(cap.server?.url, 'https://campusmart.vemu.edu.in');
});

test('HOD and Principal meeting notification validators, filters, student targeting, and SMS formatting work accurately', () => {
  // HOD requires a specific department (not All Departments)
  const hodAllDepts = validateAndCreateMeetingNotification({
    authority: 'HOD',
    issuerName: 'Dr. Ramesh Babu',
    department: 'All Departments',
    targetYears: '3rd Year',
    title: 'Project Batch Allocation',
    schedule: 'Today · 2:30 PM',
    venue: MEETING_VENUES[2],
    urgency: 'Urgent',
    agenda: 'All 3rd year CSE teams must bring project abstracts.',
  });
  assert.equal(hodAllDepts.ok, false);

  // Invalid optional phone
  const badPhone = validateAndCreateMeetingNotification({
    authority: 'Principal',
    issuerName: 'Dr. Naveen Kumar',
    department: 'All Departments',
    targetYears: 'All Years',
    title: 'Campus Exam Briefing',
    schedule: 'Tomorrow · 10:00 AM',
    venue: MEETING_VENUES[1],
    urgency: 'Scheduled',
    agenda: 'Mandatory briefing on autonomous exam regulations.',
    contactPhone: '1234',
  });
  assert.equal(badPhone.ok, false);

  const principalMeeting = validateAndCreateMeetingNotification({
    authority: 'Principal',
    issuerName: 'Dr. Naveen Kumar',
    department: 'All Departments',
    targetYears: 'All Years',
    title: 'Principal Urgent Autonomous Exam Briefing',
    schedule: 'Today · 3:15 PM',
    venue: MEETING_VENUES[1],
    urgency: 'Urgent',
    agenda: 'Attendance and hall ticket schedule instructions for all branches.',
    contactPhone: '+91 87909 43410',
    idSeed: 'p1',
  });
  assert.equal(principalMeeting.ok, true);

  const hodMeeting = validateAndCreateMeetingNotification({
    authority: 'HOD',
    issuerName: 'Dr. S. Kavitha',
    department: 'CSE',
    targetYears: '3rd Year',
    title: 'CSE Mini-Project Review Meeting',
    schedule: 'Fri · 11:00 AM',
    venue: MEETING_VENUES[2],
    urgency: 'Scheduled',
    agenda: 'Bring signed project synopsis and attendance log.',
    idSeed: 'h1',
  });
  assert.equal(hodMeeting.ok, true);

  if (principalMeeting.ok && hodMeeting.ok) {
    const all = [principalMeeting.meeting, hodMeeting.meeting];
    assert.equal(filterMeetingNotifications(all, 'Principal', 'All', '').length, 1);
    // All Departments Principal meeting still surfaces when filtering by ECE
    assert.equal(filterMeetingNotifications(all, 'All', 'ECE', '').length, 1);
    assert.equal(filterMeetingNotifications(all, 'HOD', 'CSE', 'Mini-Project').length, 1);

    assert.equal(doesMeetingAffectStudent(principalMeeting.meeting, 'ECE', '2nd Year'), true);
    assert.equal(doesMeetingAffectStudent(hodMeeting.meeting, 'CSE', '3rd Year'), true);
    assert.equal(doesMeetingAffectStudent(hodMeeting.meeting, 'ECE', '3rd Year'), false);

    const sms = buildMeetingNotificationSmsMessage(hodMeeting.meeting);
    assert.ok(sms.includes('CSE HOD'));
    assert.ok(sms.includes('CSE Mini-Project Review Meeting'));
    assert.ok(sms.includes('Dr. S. Kavitha'));
  }
});

test('unified campus notifications cover filtering, unread counts, deduplication, meetings, and attendance alerts', () => {
  assert.equal(NOTIFICATION_CATEGORIES.includes('Marketplace'), true);
  assert.equal(NOTIFICATION_CATEGORIES.includes('Events'), true);
  assert.equal(NOTIFICATION_CATEGORIES.includes('Meetings'), true);
  assert.equal(NOTIFICATION_CATEGORIES.includes('Attendance'), true);
  assert.equal(NOTIFICATION_CATEGORIES.includes('Campus Hub'), true);
  assert.equal(NOTIFICATION_CATEGORIES.includes('Account'), true);

  const orderNotif = createCampusNotification({
    idSeed: 'ord-1',
    category: 'Marketplace',
    severity: 'success',
    title: 'Order #VEMU-102 Confirmed',
    message: 'Pickup at CSE Department Block 4',
    sectionHref: '#marketplace',
    meta: 'PIN 4821',
    sourceId: 'order:VEMU-102',
    createdAt: '2026-12-07T04:00:00.000Z',
  });

  const dupOrderNotif = createCampusNotification({
    idSeed: 'ord-1-dup',
    category: 'Marketplace',
    severity: 'success',
    title: 'Duplicate Order #VEMU-102',
    message: 'Should be deduplicated by sourceId',
    sectionHref: '#marketplace',
    sourceId: 'order:VEMU-102',
  });

  const eventNotif = createCampusNotification({
    idSeed: 'evt-1',
    category: 'Events',
    severity: 'info',
    title: 'Event Pass Issued · TechFest 2026',
    message: 'Show gate QR at VEMU Auditorium',
    sectionHref: '#college-events',
    createdAt: '2026-12-07T04:05:00.000Z',
  });

  const hubNotif = createCampusNotification({
    idSeed: 'hub-1',
    category: 'Campus Hub',
    severity: 'info',
    title: 'Wanted Request · Mini Drafter',
    message: 'Max ₹80 at CSE Department Block 4',
    sectionHref: '#campus-hub',
    sourceId: 'req:r1',
  });

  let feed = addNotificationDeduplicated([], orderNotif);
  feed = addNotificationDeduplicated(feed, dupOrderNotif);
  feed = addNotificationDeduplicated(feed, eventNotif);
  feed = addNotificationDeduplicated(feed, hubNotif);
  assert.equal(feed.length, 3);
  assert.equal(countUnreadNotifications(feed), 3);

  const byCat = countUnreadByCategory(feed);
  assert.equal(byCat.All, 3);
  assert.equal(byCat.Marketplace, 1);
  assert.equal(byCat.Events, 1);
  assert.equal(byCat['Campus Hub'], 1);
  assert.equal(byCat.Meetings, 0);

  feed = dismissCampusNotification(feed, hubNotif.id);
  assert.equal(feed.length, 2);

  assert.equal(filterCampusNotifications(feed, 'Events', 'TechFest').length, 1);
  assert.equal(filterCampusNotifications(feed, 'Marketplace', 'PIN 4821', true).length, 1);

  feed = markNotificationRead(feed, eventNotif.id);
  assert.equal(countUnreadNotifications(feed), 1);
  assert.equal(filterCampusNotifications(feed, 'All', '', true).length, 1);

  feed = markAllNotificationsRead(feed);
  assert.equal(countUnreadNotifications(feed), 0);

  feed = dismissCampusNotification(feed, orderNotif.id);
  assert.equal(feed.length, 1);

  assert.equal(
    formatNotificationTime('2026-12-07T04:09:40.000Z', Date.parse('2026-12-07T04:10:00.000Z')),
    'Just now',
  );
  assert.equal(
    formatNotificationTime('2026-12-07T04:00:00.000Z', Date.parse('2026-12-07T04:10:00.000Z')),
    '10m ago',
  );

  const mtgCheck = validateAndCreateMeetingNotification({
    authority: 'HOD',
    issuerName: 'Dr. Ramesh',
    department: 'CSE',
    targetYears: '3rd Year',
    title: 'Lab Exam Briefing',
    schedule: 'Today · 3:00 PM',
    venue: MEETING_VENUES[0],
    urgency: 'Urgent',
    agenda: 'Attendance and record sign-off',
    idSeed: 'lab-1',
  });
  assert.equal(mtgCheck.ok, true);
  if (mtgCheck.ok) {
    const mtgNotif = buildNotificationFromMeeting(mtgCheck.meeting);
    assert.equal(mtgNotif.category, 'Meetings');
    assert.equal(mtgNotif.severity, 'urgent');
    assert.ok(mtgNotif.title.includes('CSE HOD'));
  }

  assert.equal(buildAttendanceAlertNotification(70, 80, 75), null);
  const shortage = buildAttendanceAlertNotification(50, 80, 75);
  assert.ok(shortage);
  assert.equal(shortage?.category, 'Attendance');
  assert.equal(shortage?.severity, 'urgent');

  const mobileText = buildSingleNotificationMobileText(orderNotif);
  assert.ok(mobileText.includes('[CampusMart · Marketplace]'));
  assert.ok(mobileText.includes('PIN 4821'));

  const digest = buildNotificationMobileDigest([orderNotif, { ...eventNotif, read: true }]);
  assert.ok(digest.includes('1 unread alert'));
  assert.ok(digest.includes('Order #VEMU-102 Confirmed'));
  assert.equal(digest.includes('Event Pass Issued'), false);

  assert.ok(getMobileNotificationHint('ios', false, 'default').includes('Add to Home Screen'));
  assert.ok(getMobileNotificationHint('android', true, 'granted').includes('Android mobile'));
});

test('isSafeUploadedImageDataUrl and validators reject SVG, script URLs, and oversized images', () => {
  const validPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  assert.equal(isSafeUploadedImageDataUrl(validPng), true);
  assert.equal(isSafeUploadedImageDataUrl('data:image/svg+xml;base64,PHN2Zy8+'), false);
  assert.equal(isSafeUploadedImageDataUrl('data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=='), false);
  assert.equal(isSafeUploadedImageDataUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUploadedImageDataUrl(`data:image/png;base64,${'A'.repeat(700_050)}`), false);

  const regWithSvg = validateAndRegisterStudent({
    fullName: 'Ananya Reddy',
    rollNumber: '234M1A0542',
    phoneNumber: '9876543210',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[2],
    photoDataUrl: 'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9ImFsZXJ0KDEpIi8+',
  });
  assert.equal(regWithSvg.ok, false);

  const listingWithSvg = validateAndCreateListing({
    title: 'Engineering Physics Book',
    category: 'Engineering Books',
    mode: 'Buy',
    priceInr: 45,
    department: 'CSE · 2nd Year',
    condition: ITEM_CONDITIONS[0],
    seller: 'Ananya',
    pickupSpot: CAMPUS_PICKUP_SPOTS[0],
    sellerPhone: '9876543210',
    sellerUpiNumber: '9876543210@ybl',
    photoDataUrl: 'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9ImFsZXJ0KDEpIi8+',
  });
  assert.equal(listingWithSvg.ok, false);
});

test('sanitizeHttpUrl and study note validation block local, private, credentialed, and script URLs', () => {
  const okUrl = sanitizeHttpUrl('https://drive.google.com/file/d/vemu-notes');
  assert.equal(okUrl.ok, true);
  assert.equal(sanitizeHttpUrl('javascript:alert(1)').ok, false);
  assert.equal(sanitizeHttpUrl('https://user:pass@example.com/file').ok, false);
  assert.equal(sanitizeHttpUrl('http://localhost:3000/api/vendor/status').ok, false);
  assert.equal(sanitizeHttpUrl('http://127.0.0.1:3000').ok, false);
  assert.equal(sanitizeHttpUrl('http://169.254.169.254/latest/meta-data/').ok, false);
  assert.equal(sanitizeHttpUrl('http://10.0.0.1/admin').ok, false);
  assert.equal(sanitizeHttpUrl('http://192.168.1.10/notes').ok, false);

  const ssrfNote = validateAndCreateStudyNote({
    title: 'DBMS Unit 1 Notes',
    department: VEMU_DEPARTMENTS[0],
    yearOfStudy: STUDY_YEARS[1],
    subjectCode: 'CS301',
    summary: 'Complete normalization solved problems and mid-exam notes.',
    resourceUrl: 'http://169.254.169.254/latest/meta-data/',
    authorName: 'Ananya',
  });
  assert.equal(ssrfNote.ok, false);
});

test('isValidMeetingId and createRateLimiter enforce strict IDs and sliding-window limits', () => {
  assert.equal(isValidMeetingId('mtg-abc_123'), true);
  assert.equal(isValidMeetingId('mtg-m48k9-102'), true);
  assert.equal(isValidMeetingId('../etc/passwd'), false);
  assert.equal(isValidMeetingId('mtg-bad id'), false);
  assert.equal(isValidMeetingId('arbitrary-id'), false);

  const limiter = createRateLimiter(3, 10_000);
  assert.equal(limiter.consume('198.51.100.1', 1000).allowed, true);
  assert.equal(limiter.consume('198.51.100.1', 2000).allowed, true);
  assert.equal(limiter.consume('198.51.100.1', 3000).allowed, true);

  const blocked = limiter.consume('198.51.100.1', 4000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 7);

  // Different IP remains unaffected
  assert.equal(limiter.consume('198.51.100.2', 4000).allowed, true);

  // After window slides past 1000 + 10000 = 11000, attempt succeeds again
  assert.equal(limiter.consume('198.51.100.1', 11001).allowed, true);
});

test('campus Google Maps pure helpers format distances/durations and detect quota errors without hardcoded coordinates', async () => {
  const {
    CAMPUS_GOOGLE_MAPS_PRESETS,
    VEMU_CAMPUS_PRIMARY_QUERY,
    formatRouteDistanceMeters,
    formatRouteDurationMillis,
    isGoogleMapsQuotaError,
  } = await import('./timeline');

  assert.ok(VEMU_CAMPUS_PRIMARY_QUERY.includes('VEMU Institute of Technology'));
  assert.ok(CAMPUS_GOOGLE_MAPS_PRESETS.length >= 4);
  assert.equal(CAMPUS_GOOGLE_MAPS_PRESETS[0].id, 'vemu-campus');

  assert.equal(formatRouteDistanceMeters(450), '450 m');
  assert.equal(formatRouteDistanceMeters(3250), '3.3 km');
  assert.equal(formatRouteDistanceMeters(0), '—');

  assert.equal(formatRouteDurationMillis(15 * 60_000), '15 min');
  assert.equal(formatRouteDurationMillis(95 * 60_000), '1 hr 35 min');
  assert.equal(formatRouteDurationMillis(null), '—');

  assert.equal(isGoogleMapsQuotaError({ status: 429 }), true);
  assert.equal(isGoogleMapsQuotaError({ error: { status: 'RESOURCE_EXHAUSTED' } }), true);
  assert.equal(isGoogleMapsQuotaError(new Error('OVER_QUERY_LIMIT reached')), true);
  assert.equal(isGoogleMapsQuotaError(new Error('Zero results found')), false);
});

test('app version constants, semver comparison, release detection, and TWA config stay in sync', () => {
  assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/);
  assert.ok(Number.isInteger(APP_VERSION_CODE) && APP_VERSION_CODE >= 1);
  assert.ok(APP_RELEASE_NOTES.length >= 1);
  assert.equal(APP_RELEASE_NOTES[0].version, APP_VERSION);
  assert.ok(APP_RELEASE_NOTES[0].highlights.length >= 1);

  const twa = buildTwaManifestConfig('https://campusmart.vemu.edu.in/');
  assert.equal(twa.appVersionName, APP_VERSION);
  assert.equal(twa.appVersionCode, APP_VERSION_CODE);

  assert.equal(compareSemver('1.1.0', '1.1.0'), 0);
  assert.equal(compareSemver('v1.2.0', '1.1.9'), 1);
  assert.equal(compareSemver('1.0.5', '1.1.0'), -1);
  assert.equal(compareSemver('2.0.0', '1.99.99'), 1);

  assert.equal(
    isNewerAppRelease(
      { version: '1.1.0', buildId: 'dev-1.1.0' },
      { version: '1.1.0', buildId: 'dev-1.1.0' },
    ),
    false,
  );
  assert.equal(
    isNewerAppRelease(
      { version: '1.1.0', buildId: 'v1.1.0-20261216000000' },
      { version: '1.1.0', buildId: 'v1.1.0-20261216010000' },
    ),
    true,
  );
  assert.equal(isNewerAppRelease({ version: '1.1.0' }, { version: '1.2.0' }), true);
  assert.equal(
    isNewerAppRelease(
      { version: '1.2.0', buildId: 'v1.2.0-b' },
      { version: '1.1.0', buildId: 'v1.1.0-a' },
    ),
    false,
  );
  assert.equal(isNewerAppRelease({ version: '1.1.0' }, { version: 'not-a-version' }), false);
  assert.equal(isNewerAppRelease(null, { version: '1.2.0' }), false);
});

test('describeGeolocationError returns accurate guidance for policy blocks, denials, and timeouts', () => {
  assert.ok(
    describeGeolocationError({
      code: 1,
      message: 'Geolocation has been disabled in this document by permissions policy.',
    }).includes('embedded view'),
  );
  assert.ok(describeGeolocationError({ code: 1, message: 'User denied Geolocation' }).includes('browser'));
  assert.ok(describeGeolocationError({ code: 2 }).includes('starting place'));
  assert.ok(describeGeolocationError({ code: 3 }).includes('timed out'));
  assert.ok(describeGeolocationError(null).includes('starting place'));

  assert.equal(
    isGeolocationPolicyBlocked({ message: 'Geolocation disabled by permissions policy' }),
    true,
  );
  assert.equal(isGeolocationPolicyBlocked({ code: 1, message: 'User denied' }), false);

  const gmapsUrl = buildGoogleMapsDirectionsUrl({
    destinationName: 'VEMU Institute of Technology',
    destinationPlaceId: 'ChIJtest123',
    travelMode: 'WALKING',
  });
  assert.ok(gmapsUrl.startsWith('https://www.google.com/maps/dir/?'));
  assert.ok(gmapsUrl.includes('destination_place_id=ChIJtest123'));
  assert.ok(gmapsUrl.includes('travelmode=walking'));
  assert.equal(gmapsUrl.includes('origin='), false);

  const gmapsWithOrigin = buildGoogleMapsDirectionsUrl({
    destinationName: 'VEMU Institute of Technology',
    originName: 'Tirupati',
  });
  assert.ok(gmapsWithOrigin.includes('origin=Tirupati'));
});

test('sell-only listings and orders enforce return-date rules, optional seller UPI, and return status', () => {
  assert.equal(isValidIsoDateString('2026-12-24'), true);
  assert.equal(isValidIsoDateString('2026-02-30'), false);
  assert.equal(isValidIsoDateString('24-12-2026'), false);
  assert.equal(getIsoDateDaysFromNow(7, new Date(2026, 11, 17)), '2026-12-24');
  assert.ok(formatReturnDateLabel('2026-12-24').includes('2026'));
  assert.ok(formatReturnDateLabel('2026-12-24', 'After Lab Exam').includes('After Lab Exam'));

  assert.equal(validateReturnDate('', { required: true }).ok, false);
  assert.equal(validateReturnDate('', { required: false }).ok, true);
  assert.equal(validateReturnDate('2026-12-10', { minDate: '2026-12-17' }).ok, false);
  assert.equal(
    validateReturnDate('2026-12-30', { minDate: '2026-12-17', maxDate: '2026-12-24' }).ok,
    false,
  );
  assert.equal(
    validateReturnDate('2026-12-22', { minDate: '2026-12-17', maxDate: '2026-12-24' }).ok,
    true,
  );

  // Missing required return date fails when requireReturnDate is enabled
  const missingReturn = validateAndCreateListing({
    title: 'Omega Mini Drafter & Sheet Tube',
    category: 'Drafters & Drawing Tools',
    priceInr: 60,
    department: 'MECH · 2nd Year',
    condition: ITEM_CONDITIONS[1],
    seller: 'Praveen Kumar',
    pickupSpot: CAMPUS_PICKUP_SPOTS[2],
    sellerPhone: '9876543210',
    sellerUpiNumber: '',
    requireReturnDate: true,
    minReturnDate: '2026-12-17',
  });
  assert.equal(missingReturn.ok, false);

  // Blank UPI is allowed (optional), mode is forced to Buy (For Sale), and return date is saved
  const sellRes = validateAndCreateListing({
    title: 'Omega Mini Drafter & Sheet Tube',
    category: 'Drafters & Drawing Tools',
    priceInr: 60,
    department: 'MECH · 2nd Year',
    condition: ITEM_CONDITIONS[1],
    seller: 'Praveen Kumar',
    pickupSpot: CAMPUS_PICKUP_SPOTS[2],
    sellerPhone: '9876543210',
    sellerUpiNumber: '',
    returnByDate: '2026-12-24',
    returnNote: 'After Lab Exam',
    requireReturnDate: true,
    minReturnDate: '2026-12-17',
    idSeed: 'sell1',
  });
  assert.equal(sellRes.ok, true);
  if (!sellRes.ok) return;

  assert.equal(sellRes.item.mode, 'Buy');
  assert.equal(sellRes.item.priceInr, 60);
  assert.equal(sellRes.item.sellerUpiNumber, undefined);
  assert.equal(sellRes.item.returnByDate, '2026-12-24');
  assert.equal(sellRes.item.returnNote, 'After Lab Exam');
  assert.equal(getEarliestReturnDate([sellRes.item]), '2026-12-24');

  const listingSms = buildSellerListingSmsMessage(sellRes.item);
  assert.ok(listingSms.includes('₹60'));
  assert.ok(listingSms.includes('Return by:'));
  assert.ok(listingSms.includes('After Lab Exam'));

  // Search matches returnNote
  assert.equal(filterMarketplaceItems([sellRes.item], 'All', 'Buy', 'lab exam').length, 1);

  // Order rejects return date after seller deadline
  const lateOrder = validateAndCreateOrder({
    studentName: 'Sneha Reddy',
    rollNumber: '234M1A0544',
    phoneNumber: '9123456789',
    paymentMethod: 'Cash on Pickup',
    pickupSpot: CAMPUS_PICKUP_SPOTS[2],
    timeSlot: PICKUP_TIME_SLOTS[1],
    items: [sellRes.item],
    returnByDate: '2026-12-30',
    requireReturnDate: true,
    minReturnDate: '2026-12-17',
  });
  assert.equal(lateOrder.ok, false);

  // Valid order within seller return deadline
  const orderRes = validateAndCreateOrder({
    studentName: 'Sneha Reddy',
    rollNumber: '234M1A0544',
    phoneNumber: '9123456789',
    paymentMethod: 'Cash on Pickup',
    pickupSpot: CAMPUS_PICKUP_SPOTS[2],
    timeSlot: PICKUP_TIME_SLOTS[1],
    items: [sellRes.item],
    returnByDate: '2026-12-22',
    returnNote: 'Before 4 PM',
    requireReturnDate: true,
    minReturnDate: '2026-12-17',
    orderNumberSeed: 7021,
    pickupPinSeed: 3914,
  });
  assert.equal(orderRes.ok, true);
  if (orderRes.ok) {
    assert.equal(orderRes.order.totalInr, 60);
    assert.equal(orderRes.order.returnByDate, '2026-12-22');
    assert.equal(orderRes.order.returnNote, 'Before 4 PM');
    const sms = buildOrderSmsMessage(orderRes.order);
    assert.ok(sms.includes('₹60'));
    assert.ok(sms.includes('Return by:'));
    assert.ok(sms.includes('Before 4 PM'));

    const returnedOrder = { ...orderRes.order, status: 'Returned' as const };
    const stats = calculateOrderHistoryStats([returnedOrder], [sellRes.item]);
    assert.equal(stats.completedPurchases, 1);
    assert.equal(stats.pendingPurchases, 0);
    assert.equal(stats.completedSales, 1);
    assert.equal(getListingSaleStatus(sellRes.item, [returnedOrder]).status, 'Handover Complete');
    assert.equal(filterOrdersForHistory([returnedOrder], 'Before 4 PM', 'Returned').length, 1);
  }

  assert.equal(getNotificationCategoryLabel('Marketplace'), 'Sell & Orders');
  assert.equal(getNotificationCategoryLabel('Events'), 'Events');
  assert.equal(getNotificationCategoryLabel('All'), 'All');
});

test('return time slots, countdown labels, soonest sort, upcoming return order, and request return dates', () => {
  assert.ok(RETURN_TIME_SLOTS.includes('After Labs · 4:15 PM'));
  assert.ok(RETURN_TIME_SLOTS.includes('Lunch Break · 1:15 PM'));

  const fullLabel = formatReturnDateLabel('2026-12-24', 'After Lab Exam', 'After Labs · 4:15 PM');
  assert.ok(fullLabel.includes('2026'));
  assert.ok(fullLabel.includes('After Labs · 4:15 PM'));
  assert.ok(fullLabel.includes('After Lab Exam'));

  assert.equal(getReturnDateCountdown('', '2026-12-17'), null);
  assert.equal(getReturnDateCountdown('invalid', '2026-12-17'), null);

  const overdue2 = getReturnDateCountdown('2026-12-15', '2026-12-17');
  assert.equal(overdue2?.status, 'overdue');
  assert.equal(overdue2?.label, 'Overdue by 2 days');

  const overdue1 = getReturnDateCountdown('2026-12-16', '2026-12-17');
  assert.equal(overdue1?.label, 'Overdue by 1 day');

  const dueToday = getReturnDateCountdown('2026-12-17', '2026-12-17');
  assert.equal(dueToday?.status, 'today');
  assert.equal(dueToday?.label, 'Due today');

  const dueTomorrow = getReturnDateCountdown('2026-12-18', '2026-12-17');
  assert.equal(dueTomorrow?.status, 'tomorrow');
  assert.equal(dueTomorrow?.label, 'Due tomorrow');

  const upcoming7 = getReturnDateCountdown('2026-12-24', '2026-12-17');
  assert.equal(upcoming7?.status, 'upcoming');
  assert.equal(upcoming7?.label, 'In 7 days');

  const lateListing = validateAndCreateListing({
    title: 'Engineering Physics Manual',
    category: 'Engineering Books',
    priceInr: 45,
    department: 'ECE · 2nd Year',
    condition: ITEM_CONDITIONS[1],
    seller: 'Ravi Teja',
    pickupSpot: CAMPUS_PICKUP_SPOTS[0],
    sellerPhone: '9876543210',
    returnByDate: '2026-12-25',
    returnTime: 'After Labs · 4:15 PM',
    requireReturnDate: true,
    minReturnDate: '2026-12-17',
    idSeed: 'ret-late',
  });
  const soonListing = validateAndCreateListing({
    title: 'Casio Scientific Calculator',
    category: 'Calculators & Stationery',
    priceInr: 80,
    department: 'CSE · 3rd Year',
    condition: ITEM_CONDITIONS[1],
    seller: 'Ananya Rao',
    pickupSpot: CAMPUS_PICKUP_SPOTS[1],
    sellerPhone: '9876543211',
    returnByDate: '2026-12-19',
    returnTime: 'Morning · 9:00 AM',
    requireReturnDate: true,
    minReturnDate: '2026-12-17',
    idSeed: 'ret-soon',
  });
  const noDateListing = validateAndCreateListing({
    title: 'Legacy Drawing Sheet Tube',
    category: 'Drafters & Drawing Tools',
    priceInr: 30,
    department: 'CIVIL · 2nd Year',
    condition: ITEM_CONDITIONS[1],
    seller: 'Karthik V',
    pickupSpot: CAMPUS_PICKUP_SPOTS[2],
    sellerPhone: '9876543212',
    requireReturnDate: false,
    idSeed: 'ret-none',
  });
  assert.equal(lateListing.ok && soonListing.ok && noDateListing.ok, true);
  if (!lateListing.ok || !soonListing.ok || !noDateListing.ok) return;

  assert.equal(lateListing.item.returnTime, 'After Labs · 4:15 PM');
  assert.ok(buildSellerListingSmsMessage(lateListing.item).includes('After Labs · 4:15 PM'));

  const sorted = sortMarketplaceItems(
    [noDateListing.item, lateListing.item, soonListing.item],
    'return-asc',
  );
  assert.deepEqual(
    sorted.map((i) => i.id),
    [soonListing.item.id, lateListing.item.id, noDateListing.item.id],
  );

  const ordSoon = validateAndCreateOrder({
    studentName: 'Divya S',
    rollNumber: '234M1A0512',
    phoneNumber: '9123456780',
    paymentMethod: 'Cash on Pickup',
    pickupSpot: CAMPUS_PICKUP_SPOTS[1],
    timeSlot: PICKUP_TIME_SLOTS[0],
    items: [soonListing.item],
    returnByDate: '2026-12-19',
    returnTime: 'Lunch Break · 1:15 PM',
    requireReturnDate: true,
    minReturnDate: '2026-12-17',
    orderNumberSeed: 8101,
    pickupPinSeed: 1234,
  });
  const ordLate = validateAndCreateOrder({
    studentName: 'Divya S',
    rollNumber: '234M1A0512',
    phoneNumber: '9123456780',
    paymentMethod: 'Cash on Pickup',
    pickupSpot: CAMPUS_PICKUP_SPOTS[0],
    timeSlot: PICKUP_TIME_SLOTS[0],
    items: [lateListing.item],
    returnByDate: '2026-12-23',
    returnTime: 'Evening · 5:30 PM',
    requireReturnDate: true,
    minReturnDate: '2026-12-17',
    orderNumberSeed: 8102,
    pickupPinSeed: 5678,
  });
  assert.equal(ordSoon.ok && ordLate.ok, true);
  if (ordSoon.ok && ordLate.ok) {
    assert.equal(ordSoon.order.returnTime, 'Lunch Break · 1:15 PM');
    assert.ok(buildOrderSmsMessage(ordSoon.order).includes('Lunch Break · 1:15 PM'));

    const returnedSoon = { ...ordSoon.order, status: 'Returned' as const };
    const overdueOrder = { ...ordLate.order, orderId: 'VEMU-8100', returnByDate: '2026-12-15' };
    assert.equal(
      getNextUpcomingReturnOrder([ordLate.order, ordSoon.order])?.orderId,
      ordSoon.order.orderId,
    );
    assert.equal(
      getNextUpcomingReturnOrder([returnedSoon, ordLate.order])?.orderId,
      ordLate.order.orderId,
    );
    assert.equal(
      getNextUpcomingReturnOrder([returnedSoon, ordLate.order, overdueOrder])?.orderId,
      overdueOrder.orderId,
    );
    assert.equal(getNextUpcomingReturnOrder([returnedSoon]), null);
  }

  const pastReq = validateAndCreateItemRequest({
    title: 'White Lab Coat',
    category: 'Lab Aprons',
    maxBudgetInr: 40,
    pickupSpot: CAMPUS_PICKUP_SPOTS[0],
    returnByDate: '2026-12-10',
    minReturnDate: '2026-12-17',
    requesterName: 'Suresh K',
    requesterPhone: '9876543219',
    department: 'CSE · 2nd Year',
  });
  assert.equal(pastReq.ok, false);

  const validReq = validateAndCreateItemRequest({
    title: 'White Lab Coat',
    category: 'Lab Aprons',
    maxBudgetInr: 40,
    pickupSpot: CAMPUS_PICKUP_SPOTS[0],
    returnByDate: '2026-12-26',
    minReturnDate: '2026-12-17',
    requesterName: 'Suresh K',
    requesterPhone: '9876543219',
    department: 'CSE · 2nd Year',
    idSeed: 'reqret1',
  });
  assert.equal(validReq.ok, true);
  if (validReq.ok) {
    assert.equal(validReq.request.returnByDate, '2026-12-26');
    const reqSms = buildRequestFulfillSmsMessage(validReq.request);
    assert.ok(reqSms.includes('Return by:'));
    assert.ok(reqSms.includes('2026'));
  }
});

test('rent listings enforce deposit bounds, format period labels, filter cleanly, and include refundable deposits in orders', () => {
  assert.ok(RENT_PERIOD_OPTIONS.some((o) => o.value === 'week' && o.shortLabel === '/week'));
  assert.equal(MAX_RENT_DEPOSIT_INR, 500);

  // Rejects invalid deposit above max
  const badDeposit = validateAndCreateListing({
    title: 'Scientific Calculator',
    category: 'Calculators & Stationery',
    mode: 'Rent',
    priceInr: 30,
    rentPeriod: 'day',
    depositInr: 750,
    department: 'CSE · 2nd Year',
    condition: ITEM_CONDITIONS[1],
    seller: 'Manoj K',
    pickupSpot: CAMPUS_PICKUP_SPOTS[0],
    sellerPhone: '9876543210',
    returnByDate: '2026-12-28',
    requireReturnDate: true,
    minReturnDate: '2026-12-22',
  });
  assert.equal(badDeposit.ok, false);

  // Legacy Exchange mode is still forced to Buy (Sell-only + Rent)
  const forcedSell = validateAndCreateListing({
    title: 'Engineering Physics Book',
    category: 'Engineering Books',
    mode: 'Exchange',
    priceInr: 45,
    department: 'ECE · 2nd Year',
    condition: ITEM_CONDITIONS[1],
    seller: 'Lakshmi P',
    pickupSpot: CAMPUS_PICKUP_SPOTS[1],
    sellerPhone: '9876543211',
    returnByDate: '2026-12-29',
    requireReturnDate: true,
    minReturnDate: '2026-12-22',
    idSeed: 'sell-forced',
  });
  assert.equal(forcedSell.ok, true);
  if (!forcedSell.ok) return;
  assert.equal(forcedSell.item.mode, 'Buy');
  assert.equal(formatListingPriceLabel(forcedSell.item), '₹45');
  assert.equal(getListingModeBadgeLabel(forcedSell.item.mode), 'For Sale');

  // Valid Rent listing with weekly rate and optional deposit
  const rentRes = validateAndCreateListing({
    title: 'Omega Mini Drafter Rental',
    category: 'Drafters & Drawing Tools',
    mode: 'Rent',
    priceInr: 35,
    rentPeriod: 'week',
    depositInr: 100,
    department: 'MECH · 3rd Year',
    condition: ITEM_CONDITIONS[1],
    seller: 'Harish V',
    pickupSpot: CAMPUS_PICKUP_SPOTS[2],
    sellerPhone: '9876543212',
    sellerUpiNumber: '',
    returnByDate: '2026-12-29',
    returnTime: 'After Labs · 4:15 PM',
    requireReturnDate: true,
    minReturnDate: '2026-12-22',
    idSeed: 'rent-1',
  });
  assert.equal(rentRes.ok, true);
  if (!rentRes.ok) return;
  assert.equal(rentRes.item.mode, 'Rent');
  assert.equal(rentRes.item.rentPeriod, 'week');
  assert.equal(rentRes.item.depositInr, 100);
  assert.equal(formatListingPriceLabel(rentRes.item), '₹35/week');
  assert.equal(getListingModeBadgeLabel(rentRes.item.mode), 'For Rent');

  const rentSms = buildSellerListingSmsMessage(rentRes.item);
  assert.ok(rentSms.includes('for rent'));
  assert.ok(rentSms.includes('₹35/week'));
  assert.ok(rentSms.includes('₹100 refundable deposit'));

  // Mode filtering & search for "rent"
  const catalog = [forcedSell.item, rentRes.item];
  assert.equal(filterMarketplaceItems(catalog, 'All', 'All', '').length, 2);
  assert.equal(filterMarketplaceItems(catalog, 'All', 'Rent', '').length, 1);
  assert.equal(filterMarketplaceItems(catalog, 'All', 'Buy', '').length, 1);
  assert.equal(filterMarketplaceItems(catalog, 'All', 'All', 'rent').length, 1);

  // Mixed cart deposit + payable totals
  assert.equal(calculateCartTotal(catalog), 80);
  assert.equal(calculateCartDepositTotal(catalog), 100);
  assert.equal(calculateCartPayableTotal(catalog), 180);

  const ordRes = validateAndCreateOrder({
    studentName: 'Sneha Reddy',
    rollNumber: '234M1A0544',
    phoneNumber: '9123456789',
    paymentMethod: 'Cash on Pickup',
    pickupSpot: CAMPUS_PICKUP_SPOTS[2],
    timeSlot: PICKUP_TIME_SLOTS[1],
    items: catalog,
    returnByDate: '2026-12-28',
    requireReturnDate: true,
    minReturnDate: '2026-12-22',
    orderNumberSeed: 9021,
    pickupPinSeed: 4512,
  });
  assert.equal(ordRes.ok, true);
  if (ordRes.ok) {
    assert.equal(ordRes.order.depositTotalInr, 100);
    assert.equal(ordRes.order.totalInr, 180);
    const ordSms = buildOrderSmsMessage(ordRes.order);
    assert.ok(ordSms.includes('₹180'));
    assert.ok(ordSms.includes('₹100 refundable deposit'));
  }
});

test('mergeMeetingLists combines API and cloud meetings, preserves contactPhone, and sorts newest first', () => {
  const apiOnly = validateAndCreateMeetingNotification({
    authority: 'Principal',
    issuerName: 'Dr. Naveen Kumar',
    department: 'All Departments',
    targetYears: 'All Years',
    title: 'API Only Urgent Assembly',
    schedule: 'Today · 3:00 PM',
    venue: MEETING_VENUES[0],
    urgency: 'Urgent',
    agenda: 'Mandatory campus assembly for all students.',
    contactPhone: '9876543210',
    idSeed: 'api1',
  });
  const sharedApi = validateAndCreateMeetingNotification({
    authority: 'HOD',
    issuerName: 'HOD CSE',
    department: 'CSE',
    targetYears: '3rd Year',
    title: 'Project Review',
    schedule: 'Today · 2:00 PM',
    venue: MEETING_VENUES[2],
    urgency: 'Urgent',
    agenda: 'Bring abstracts and lab record.',
    contactPhone: '9123456789',
    idSeed: 'shared1',
  });
  const cloudOnly = validateAndCreateMeetingNotification({
    authority: 'HOD',
    issuerName: 'HOD ECE',
    department: 'ECE',
    targetYears: '4th Year',
    title: 'Placement Readiness Briefing',
    schedule: 'Tomorrow · 10:00 AM',
    venue: MEETING_VENUES[3],
    urgency: 'Scheduled',
    agenda: 'Carry updated resumes for verification.',
    idSeed: 'cloud1',
  });
  assert.equal(apiOnly.ok && sharedApi.ok && cloudOnly.ok, true);
  if (!apiOnly.ok || !sharedApi.ok || !cloudOnly.ok) return;

  const mApiOnly = { ...apiOnly.meeting, createdAt: '2026-12-23T08:00:00.000Z' };
  const mSharedApi = { ...sharedApi.meeting, createdAt: '2026-12-23T09:00:00.000Z' };
  const mSharedCloud = {
    ...sharedApi.meeting,
    title: 'Project Review (Updated)',
    contactPhone: undefined,
    createdAt: '2026-12-23T09:30:00.000Z',
  };
  const mCloudOnly = { ...cloudOnly.meeting, createdAt: '2026-12-23T10:00:00.000Z' };

  const merged = mergeMeetingLists([mApiOnly, mSharedApi], [mSharedCloud, mCloudOnly]);
  assert.equal(merged.length, 3);
  assert.deepEqual(
    merged.map((m) => m.id),
    [mCloudOnly.id, mSharedCloud.id, mApiOnly.id],
  );
  assert.equal(merged[1].title, 'Project Review (Updated)');
  assert.equal(merged[1].contactPhone, '9123456789');
});
