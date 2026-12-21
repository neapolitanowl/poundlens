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
    out=Path(args.output);out.parent.mkdir(parents=True,exist_ok=True)
    tmp=out.with_suffix('.tmp');tmp.write_text(json.dumps(public_snapshot(day,*totals,rows),indent=2)+'\n');tmp.replace(out)
    print('Wrote consenting-visitor aggregate for',day)

if __name__=='__main__': main()
