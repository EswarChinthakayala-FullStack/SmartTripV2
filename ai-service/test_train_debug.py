from agents.orchestrator_agent import OrchestratorAgent
import json

def test():
    orch = OrchestratorAgent()
    try:
        # Test with known station codes first
        res = orch.train_search("MAS", "NDLS", "2024-05-20")
        print("Success with codes!")
        print(f"Found {len(res.get('trains', []))} trains")
        
        # Test with city names
        res2 = orch.train_search("Chennai", "Delhi", "2024-05-20")
        print("Success with city names!")
        print(f"Found {len(res2.get('trains', []))} trains")
        
    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    test()
