import pandas as pd
from collections import Counter

FILE_PATH = r"C:\Users\rajverma.ext\OneDrive - Deloitte (O365D)\Desktop\Agent_Pipeline\data\raw\twcs.csv"

brand_counts = Counter()

for chunk in pd.read_csv(
    FILE_PATH,
    chunksize=100_1000,
    usecols=["author_id" , "inbound"],
    low_memory= False
):
    outbound = chunk[chunk["inbound"]==False]

    for author_id in outbound["author_id"].dropna():
        brand_counts[str(author_id)] +=1

print("\nTop Brands / Support Accounts")
print("=" * 60)

for brand , count in brand_counts.most_common(30):
    print(f"{brand:30} {count: ,}")