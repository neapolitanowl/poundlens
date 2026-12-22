"""Publish only aggregate, consented GA4 metrics; never export raw search strings or individual histories."""
import argparse
import datetime as dt
import json
import os
from pathlib import Path
from zoneinfo import ZoneInfo
TOPICS = frozenset(('mp-expenses','government','ministers','travel','hospitality','connected','tv-licences','rent','council-tax','donors','contracts','councils','statistics'))

def public_snapshot(day, views, users, rows):
    if not all(isinstance(x,int) and x>=0 for x in (views,users)):
        raise ValueError('Invalid aggregate metrics')
    filtered = sorted(({'key':k,'count':n} for k,n in rows if k in TOPICS and isinstance(n,int) and n>=10),key=lambda x:(-x['count'],x['key']))[:5]
    return {'schema':1,'status':'available','date':day.isoformat(),'pageViews':views,'activeUsers':users,'topics':filtered}

def public_member_index(site):
    """Only verified public IDs and names from the published snapshots."""
    files=[site/'data/index.json',*sorted((site/'archive').glob('*/index.json'),reverse=True)]
    members={}
    for path in files:
        if not path.exists(): continue
        for row in sorted(json.loads(path.read_text())['members'],key=lambda r:r['year'],reverse=True):
            key=str(row['id'])
            if key.isdecimal() and len(key)<=7 and row.get('identity') in ('matched','reviewed_alias'):
                members.setdefault(key,{'name':row['name'],'year':row['year']})
    return members

def public_lookups(rows, members):
    # Publish only public topic codes/verified Parliament IDs. Require at least
    # ten distinct GA users per item, not merely ten clicks from one visitor.
    result=[]
    for kind,key,count,users in rows:
        if type(count) is not int or type(users) is not int or count<10 or users<10: continue
        if kind=='topic' and key in TOPICS:
            result.append({'kind':'topic','key':key,'count':count})
        elif kind=='mp' and key in members:
            result.append({'kind':'mp','key':key,'count':count,**members[key]})
    return sorted(result,key=lambda x:(-x['count'],x['kind'],x['key']))[:5]

def history_snapshot(start,end,rows):
    if start>end:raise ValueError("Invalid analytics report period")
    selected=[]
    seen=set()
    for raw,views,users in rows:
        day=dt.datetime.strptime(raw,"%Y%m%d").date()
        if not start<=day<=end or day in seen or not all(type(n) is int and 0<=n<=2**53-1 for n in (views,users)):
            raise ValueError("Invalid daily aggregate")
        seen.add(day)
        # Avoid publishing daily breakdowns for tiny audiences.
        if users>=10:selected.append({"date":day.isoformat(),"pageViews":views,"activeUsers":users})
    return {"schema":1,"from":start.isoformat(),"to":end.isoformat(),"days":sorted(selected,key=lambda r:r["date"])}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',default='apps/web/transparency/site-stats.json')
    args=parser.parse_args()
    prop=os.environ.get('GA4_PROPERTY_ID','')
    if not prop.isdecimal():
        raise SystemExit('Set GA4_PROPERTY_ID to the numeric GA4 property ID (not stream or measurement ID).')
    from google.analytics.data_v1beta import BetaAnalyticsDataClient
    from google.analytics.data_v1beta.types import RunReportRequest, DateRange, Metric, Dimension, FilterExpression, Filter, FilterExpressionList
    client=BetaAnalyticsDataClient()
    day=dt.datetime.now(ZoneInfo('Europe/London')).date()-dt.timedelta(days=1)
    common=dict(property='properties/'+prop,date_ranges=[DateRange(start_date=day.isoformat(),end_date=day.isoformat())])
    overview=client.run_report(RunReportRequest(**common,metrics=[Metric(name='screenPageViews'),Metric(name='activeUsers')]))
    if getattr(overview.metadata,'subject_to_thresholding',False):
        raise SystemExit('GA withheld aggregate values; leave last reviewed report unchanged.')
    totals=[int(x.value) for x in overview.rows[0].metric_values] if overview.rows else [0,0]
    def exact(field,value):
        return FilterExpression(filter=Filter(field_name=field,string_filter=Filter.StringFilter(value=value,match_type=Filter.StringFilter.MatchType.EXACT)))
    response=client.run_report(RunReportRequest(**common,dimensions=[Dimension(name='customEvent:lookup_key')],metrics=[Metric(name='eventCount')],dimension_filter=FilterExpression(and_group=FilterExpressionList(expressions=[exact('eventName','poundlens_lookup'),exact('customEvent:lookup_type','topic')])),limit=1000))
    rows=[] if getattr(response.metadata,'subject_to_thresholding',False) else [(r.dimension_values[0].value,int(r.metric_values[0].value)) for r in response.rows]
    snapshot=public_snapshot(day,*totals,rows)
    # An optional additional GA report drives the homepage; no raw searches,
    # postcodes, visitor identifiers, or demographic inference is exported.
    both=client.run_report(RunReportRequest(**common,dimensions=[Dimension(name='customEvent:lookup_type'),Dimension(name='customEvent:lookup_key')],metrics=[Metric(name='eventCount'),Metric(name='totalUsers')],dimension_filter=exact('eventName','poundlens_lookup'),limit=5000))
    mixed=[] if getattr(both.metadata,'subject_to_thresholding',False) else [(r.dimension_values[0].value,r.dimension_values[1].value,int(r.metric_values[0].value),int(r.metric_values[1].value)) for r in both.rows]
    snapshot['lookups']=public_lookups(mixed,public_member_index(Path('apps/web')))
    out=Path(args.output);out.parent.mkdir(parents=True,exist_ok=True)
    tmp=out.with_suffix('.tmp');tmp.write_text(json.dumps(snapshot,indent=2)+'\n');tmp.replace(out)
    print('Wrote consenting-visitor aggregate for',day)
    # Retrieve historical daily aggregates directly from GA4, not the ephemeral
    # Pages deployment. Missing or thresholded days are not inferred as zero.
    start=dt.date.fromisoformat(os.environ.get('GA4_HISTORY_START_DATE','2026-01-01'))
    report=client.run_report(RunReportRequest(property='properties/'+prop,
        date_ranges=[DateRange(start_date=start.isoformat(),end_date=day.isoformat())],
        dimensions=[Dimension(name='date')],metrics=[Metric(name='screenPageViews'),Metric(name='activeUsers')],limit=10000))
    if getattr(report.metadata,'subject_to_thresholding',False) or report.row_count>len(report.rows):
        print('Historical aggregate unavailable or incomplete; leaving previous file unchanged.')
        return
    history=history_snapshot(start,day,[(r.dimension_values[0].value,int(r.metric_values[0].value),int(r.metric_values[1].value)) for r in report.rows])
    output=out.with_name('site-traffic-history.json');tmp=output.with_suffix('.tmp')
    tmp.write_text(json.dumps(history,indent=2)+'\n');tmp.replace(output)

if __name__=='__main__': main()
