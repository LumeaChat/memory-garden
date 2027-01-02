"""Retry failed batches with narrower ranges, retaining the original as last resort."""
import sys,subprocess,json
from pathlib import Path
solver,jobs,proposed=sys.argv[1:]
boards={line.split()[0]:line.rsplit(':',1)[0] for line in Path(jobs).read_text().splitlines()}
for line in Path(proposed).read_text().splitlines():
    key,phase,plan=line.split()
    if json.loads(plan):continue
    for limit in [38,26,21]:
        output=subprocess.check_output([solver],input=f'{boards[key]}:{limit}\n',text=True)
        result=output.splitlines()[int(phase)]
        if json.loads(result.split()[2]):break
    print(result,flush=True)
