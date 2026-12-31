# Wrapper so the setup script can point at Scripts/ or Content/Python/.
import os
import runpy

HERE = os.path.dirname(os.path.abspath(__file__))
TARGET = os.path.normpath(os.path.join(HERE, "..", "Content", "Python", "build_stadium.py"))
runpy.run_path(TARGET, run_name="__main__")
