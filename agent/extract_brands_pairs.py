import pandas as pd
import os

FILE_PATH = r"C:\Users\rajverma.ext\OneDrive - Deloitte (O365D)\Desktop\Agent_Pipeline\data\raw\twcs.csv"
TARGET_BRAND = "AppleSupport"

#Get AppleSupport Responses

support_rows = []

for chunk in pd.read_csv(
    FILE_PATH,
    chunksize=100_1000,
    usecols=[
        "tweet_id",
        "author_id",
        "inbound",
        "created_at",
        "text",
        "in_response_to_tweet_id"
    ],
    dtype={
        "tweet_id": str,
        "author_id": str,
        "inbound": bool,
        "created_at": str,
        "text": str,
        "in_response_to_tweet_id": str
    },
    low_memory=False,  
):

    rows = chunk[
        (chunk["author_id"] == TARGET_BRAND) &
        (chunk["inbound"] == False) &
        (chunk["in_response_to_tweet_id"].notna())
    ]
    support_rows.append(rows)

support_df = pd.concat(support_rows, ignore_index=True)
print("AppleSupport Responses Extracted:", len(support_df))

customer_ids = set(
    support_df["in_response_to_tweet_id"]
    .dropna()
    .astype(str)
)

#find customer tweets corresponding to the extracted AppleSupport responses

customer_rows = []

for chunk in pd.read_csv(
    FILE_PATH,
    chunksize=100_1000,
    usecols=[
        "tweet_id",
        "author_id",
        "inbound",
        "created_at",
        "text",
        "in_response_to_tweet_id"
    ],
    dtype={
        "tweet_id": str,
        "author_id": str,
        "inbound": bool,
        "created_at": str,
        "text": str,
        "in_response_to_tweet_id": str
    },
    low_memory=False,
):

    rows = chunk[
        (chunk["tweet_id"].isin(customer_ids)) &
        (chunk["inbound"] == True)
    ]
    customer_rows.append(rows)

customer_df = pd.concat(customer_rows, ignore_index=True)
print("Customer Tweets Extracted:", len(customer_df))

#create query -> response pair

customer_df = customer_df.rename(columns={"tweet_id": "customer_tweet_id", "text": "customer_query", "created_at": "customer_created_at"})
support_df = support_df.rename(columns={"tweet_id": "support_tweet_id", "text": "support_response", "created_at": "support_created_at"})

pairs = support_df.merge(
    customer_df,
    left_on="in_response_to_tweet_id",
    right_on="customer_tweet_id",
    how="inner"
)
pairs["brand"] = TARGET_BRAND

pairs  = pairs[[
    "brand",
    "customer_tweet_id",
    "customer_query",
    "customer_created_at",
    "support_tweet_id",
    "support_response",
    "support_created_at"
]]

#save the file

output_dir = r"..\data\processed"
os.makedirs(output_dir, exist_ok=True)
output_file = os.path.join(output_dir, "apple_support_pairs.csv")
pairs.to_csv(output_file, index=False)
print("\nDone")
print("Pairs Extracted:", len(pairs))
print("Query-Response Pairs Saved:", output_file)
print("\nSample Pairs:")
print(pairs.head(5).to_string(index=False))


