"""Version 1 of conservative, explainable purpose and expense classifications.

No legal finding is inferred from a claim. No free-text narratives are exported.
"""
import re
PURPOSES={
 'constituency_office':'Constituency office (explicit)', 'office':'Office & constituency support',
 'staff':'Staffing & volunteers', 'staff_travel':'Staff travel', 'local_travel':'MP constituency travel',
 'mp_travel':'MP parliamentary travel', 'travel_unspecified':'Travel (beneficiary unspecified)',
 'accommodation':'MP accommodation (residential / hotel)', 'family':'Dependants & carers',
 'transition':'Office set-up / winding-up', 'private_explicit':'Explicit private / non-work purpose', 'other':'Other / purpose unclear'}
ITEMS={
 'office_rent':'Office rent', 'residential_rent':'Residential accommodation rent', 'rent_other':'Rent (location unspecified)',
 'property_charges':'Service charges & ground rent', 'rent_income':'Rental income / adjustments',
 'office_tv':'Office TV licence', 'residential_tv':'Accommodation TV licence', 'tv_other':'TV licence (location unspecified)',
 'car_mileage':'Car mileage / own vehicle', 'car_hire':'Vehicle hire / hire fuel', 'taxi':'Taxi', 'rail':'Train / rail',
 'underground':'Underground / metro', 'bus':'Bus', 'air':'Air travel', 'ferry':'Ferry', 'cycle_motorcycle':'Bicycle / motorcycle',
 'parking_tolls':'Parking, congestion & tolls', 'other_transport':'Other / unspecified transport',
 'aggregate_travel':'Aggregated travel (mode unknown)', 'hotel':'Hotel stays', 'council_tax':'Council tax',
 'utilities':'Utilities', 'phone_internet':'Phone & internet', 'staff_pay':'Payroll / staff pay',
 'food':'Food, hospitality & subsistence', 'stationery':'Stationery & printing', 'equipment':'Equipment, furniture & IT', 'software':'Software & website services', 'postage':'Postage & couriers', 'cleaning':'Cleaning & waste collection', 'maintenance':'Maintenance & repairs', 'professional':'Professional & bought-in services', 'venues':'Venue hire & surgeries', 'publications':'News, journals & subscriptions', 'advertising':'Advertising & contact cards', 'training':'Training & recruitment', 'security':'Security', 'business_rates':'Business rates', 'insurance':'Insurance', 'volunteer':'Volunteer arrangement costs', 'other':'Other published cost type'}
DECISIONS={'paid':'IPSA paid / approved','partial':'Partial payment / refused portion','not_paid':'IPSA did not pay','repaid':'Repaid to IPSA','unknown':'Other / unknown status'}
CONTEXTS={'none':'No explicit personal-use indication','residential':'Residential / accommodation-related','family':'Family or carer-related','private_explicit':'Explicit private / non-work label','deduction':'Personal-use deduction mentioned','mention':'Personal/private-use wording; review context'}
# The source has a small controlled refusal vocabulary. Anything outside it is not republished.
REASONS={'':'','not under scheme':'Not Under Scheme','not claimable':'Not claimable','over 90 days':'Over 90 Days','insufficient evidence':'Insufficient Evidence','evidence late':'Evidence Late','duplicate claim':'Duplicate Claim','late submission':'Late submission','pre-dates ipsa scheme':'Pre-dates IPSA Scheme','pre-dates scheme':'Pre-dates Scheme','recpt not match claim':'Receipt does not match claim','wrong expense categ.':'Wrong Expense Category','withdrawn mp request':'Withdrawn at MP request','evidence received late':'Evidence Received Late','wrong cost type':'Wrong cost type','personal expenditure':'Personal expenditure','private expenditure':'Private expenditure','personal purchase':'Personal purchase','private purchase':'Private purchase','non-parliamentary expenditure':'Non-parliamentary expenditure','non-business expenditure':'Non-business expenditure'}
EXPLICIT={'personal expenditure','private expenditure','personal purchase','private purchase','non-parliamentary expenditure','non-business expenditure','private use','personal use','non-parliamentary use'}
REASONS.update({k:k.capitalize() for k in EXPLICIT if k not in REASONS})
JOURNEYS={'':'','within constituency':'Within constituency','within constituency travel':'Within constituency','constituency travel':'Within constituency','travel within constituency':'Within constituency','london-constituency mp & staff':'London–constituency MP & staff','london constituency mp & staff':'London–constituency MP & staff','between london & constituency':'London–constituency','non-london mp-to/from london':'London–constituency','london mp-to/from westminster':'London–Westminster','volunteer travel':'Volunteer travel','london-constituency family & carers':'London–constituency family & carers','parliament recall: family & carers':'Parliament recall: family & carers','parliament recall: mp':'Parliament recall: MP','extended uk travel':'Extended UK travel','other travel in uk':'Other UK travel','extended travel':'Extended travel','extended travel mp only':'Extended travel (MP)','exceptional extended journey':'Exceptional extended journey','european travel':'European travel','other travel in europe':'European travel','diverted journey':'Diverted journey','pre-approved diverted journey':'Pre-approved diverted journey','diverted journey mp only':'Diverted journey (MP)','const office to westminster':'Constituency office–Westminster','westminster to const office':'Constituency office–Westminster','london home to const office':'London–constituency office','westminster to const home':'Westminster–constituency','const home to westminster':'Westminster–constituency','staff home office to london':'Staff travel to London','staff home office to const':'Staff travel to constituency','staff travel for training':'Staff training travel','not applicable':'Not applicable'}
PERSONAL=re.compile(r'\b(?:personal|private)\s+(?:use|purchase|expenditure|expenses?)\b|\bnon[- ](?:parliamentary|business)\b',re.I)
# A literal source phrase describing a subtraction, not an inferred amount.
DEDUCTION=re.compile(r'\b(?:minus|less|deduct(?:ed|ion|ions)?|taken off|excluded|excluding)\b[^.;\n]{0,45}\b(?:personal|private) use\b|\b(?:personal|private) use\b[^.;\n]{0,20}\b(?:deducted|excluded|not claimed)\b',re.I)

def norm(s):return ' '.join(str(s or '').strip().casefold().replace('’',"'").split())
def group(category,kind,journey,reason):
    c,k,j,r=map(norm,(category,kind,journey,reason))
    if k in EXPLICIT or r in EXPLICIT:return 'private_explicit'
    if c=='accommodation':return 'accommodation'
    if c=='dependant travel' or 'family & carers' in j:return 'family'
    if c=='staff travel':return 'staff_travel'
    if c=='staffing' or k in {'staffing','payroll','pooled staffing services','pooled services: direct','professional services (staff.)'}:return 'staff'
    if c=='mp travel':return 'local_travel' if JOURNEYS.get(j)=='Within constituency' else 'mp_travel'
    if c=='travel':return 'travel_unspecified'
    if c in {'start up','winding up'}:return 'transition'
    if c in {'office costs','office costs expenditure'}:
        return 'constituency_office' if k.startswith(('const office','constituency office')) else 'office'
    return 'other'

def item(category,kind):
    c,k=map(norm,(category,kind))
    office=c in {'office costs','office costs expenditure'} or k.startswith(('const office','constituency office','office rent'))
    residential=c=='accommodation' or k.startswith(('accom','accommodation','accomm'))
    if re.search(r'\b(?:tv|television) licen[cs]e\b',k):return 'residential_tv' if residential else 'office_tv' if office else 'tv_other'
    if 'rental income' in k:return 'rent_income'
    if 'ground rent' in k or 'service charge' in k:return 'property_charges'
    if re.fullmatch(r'(?:const(?:ituency)? office |office |accom(?:m|modation)? )?rent(?: [2-9])?(?: \(wind\.? up\))?',k):return 'residential_rent' if residential else 'office_rent' if office else 'rent_other'
    if 'hotel' in k:return 'hotel'
    if k=='aggregated travel costs':return 'aggregate_travel'
    if 'taxi' in k:return 'taxi'
    if re.search(r'\brail(?:card)?\b',k):return 'rail'
    if re.search(r'\b(?:underground|tube|metro|und)\b',k):return 'underground'
    if re.search(r'\bbus\b',k):return 'bus'
    if re.search(r'\b(?:air|flight)\b',k):return 'air'
    if 'ferry' in k:return 'ferry'
    if re.search(r'\b(?:parking|congestion|toll)\b',k):return 'parking_tolls'
    if re.search(r'\b(?:motorcycle|bike|bicycle|mot cycle|mtr cycle)\b',k):return 'cycle_motorcycle'
    if 'vehicle hire' in k or 'car hire' in k:return 'car_hire'
    if 'mileage - car' in k or 'own vehicle car' in k or k=='mp mileage allowance':return 'car_mileage'
    if re.search(r'\b(?:travel|transport|public tr)\b',k):return 'other_transport'
    if 'council tax' in k:return 'council_tax'
    if re.search(r'\b(?:utilities|electricity|gas|water|fuel)\b',k):return 'utilities'
    if re.search(r'\b(?:phone|telephone|mobile|internet|landline|tel)\b',k):return 'phone_internet'
    if k=='payroll':return 'staff_pay'
    if re.search(r'\b(?:food|hospitality|subsistence)\b',k):return 'food'
    if re.search(r'\b(?:stationery|printing)\b',k):return 'stationery'
    if re.search(r'\b(?:software|website|computer sw|applications)\b',k):return 'software'
    if re.search(r'\b(?:equipment|equip|furniture|computer hw|scanner)\b',k):return 'equipment'
    if re.search(r'\b(?:postage|couriers?)\b',k):return 'postage'
    if re.search(r'\b(?:cleaning|waste disposal|waste collection|rubbish)\b',k):return 'cleaning'
    if re.search(r'\b(?:maintenance|repairs|redecorations|alterations|redecorating)\b',k):return 'maintenance'
    if re.search(r'\b(?:professional|consultancy|bought-in|pooled staffing|pooled services)\b',k):return 'professional'
    if re.search(r'\b(?:venue hire|hire of premises|surgery|surgeries|meeting)\b',k):return 'venues'
    if re.search(r'\b(?:newspapers|journals|magazines|subscriptions)\b',k):return 'publications'
    if re.search(r'\b(?:advertising|contact cards)\b',k):return 'advertising'
    if re.search(r'\b(?:training|recruitment)\b',k):return 'training'
    if 'security' in k:return 'security'
    if 'business rates' in k:return 'business_rates'
    if 'insurance' in k or 'insur.' in k:return 'insurance'
    if 'volunteer' in k and ('arrang' in k or 'agreed' in k):return 'volunteer'
    return 'other'

def decision(status,values):
    s=norm(status);claimed,paid,unpaid,repaid=values
    if s=='repaid':return 'repaid'
    if s=='not paid':return 'not_paid'
    if s in {'partpaid','part paid','part-paid'} or (s=='paid' and unpaid!=0):return 'partial'
    if s=='paid':return 'paid'
    return 'unknown'

def classify(category,kind,journey,reason,status,values,description='',details=''):
    purpose=group(category,kind,journey,reason);cost=item(category,kind)
    text=description+'\n'+details
    context='private_explicit' if purpose=='private_explicit' else 'deduction' if DEDUCTION.search(text) else 'mention' if PERSONAL.search(text) else 'residential' if purpose=='accommodation' or cost in {'residential_rent','residential_tv'} else 'family' if purpose=='family' else 'none'
    return (purpose,cost,decision(status,values),context,REASONS.get(norm(reason),'Published reason not mapped; see original CSV'),JOURNEYS.get(norm(journey),'Other published journey type'))
