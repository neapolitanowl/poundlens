"""GitHub cron is UTC; use the scheduled slot (not the runner start minute) for UK summer time."""
import datetime as dt
import os
from zoneinfo import ZoneInfo
def london_slot(cron, day=None):
    if not cron: return 'manual'
    minute,hour,*_=cron.split()
    utc=dt.datetime.combine(day or dt.datetime.now(dt.timezone.utc).date(),dt.time(int(hour),int(minute)),dt.timezone.utc)
    local=utc.astimezone(ZoneInfo('Europe/London'))
    return { (8,30):'morning',(17,30):'evening' }.get((local.hour,local.minute),'skip')
if __name__=='__main__':
    slot=london_slot(os.environ.get('SCHEDULE',''))
    print('London slot:',slot)
    if 'GITHUB_OUTPUT' in os.environ:
        with open(os.environ['GITHUB_OUTPUT'],'a') as out: out.write('slot='+slot+'\n')
