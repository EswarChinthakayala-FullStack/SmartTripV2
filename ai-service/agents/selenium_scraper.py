from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from threading import Thread, Lock
from urllib import parse
import time
import logging

log = logging.getLogger("SeleniumScraper")

class SeleniumGoogleScraper:
    
    def __init__(self, num_threads = 1, show_ui = False) -> None:
        self.__num_threads = num_threads
        self.__show_ui = show_ui
        self.__drivers = []
        self.__threads_pool = []
        self.__shared_index = 0
        self.__shared_index_lock = Lock()
        self.__images = set()

    def _initialize_scraper(self):
        pool = []
        for i in range(self.__num_threads):
            thread = Thread(target = self._create_driver)
            pool.append(thread)
            thread.start()
        
        for thread in pool:
            thread.join()
            
    def _create_threads(self):
        for i in range(self.__num_threads):
            thread = Thread(target = self._get_images, args = (self.__drivers[i],))
            self.__threads_pool.append(thread)
            thread.start()

    def _destroy_threads(self):
        for thread in self.__threads_pool:
            thread.join()
            
    def _cleanup(self):
        for driver in self.__drivers:
            try:
                driver.quit()
            except:
                pass
        self.__drivers = []

    def _create_driver(self):
        try:
            options = webdriver.ChromeOptions()
            options.add_argument("--incognito")
            if not self.__show_ui:
                options.add_argument("--headless")
            # Added common fixes for headless chrome in server environments
            options.add_argument("--no-sandbox")
            options.add_argument("--disable-dev-shm-usage")
            
            driver = webdriver.Chrome(options=options)
            self.__drivers.append(driver)
        except Exception as e:
            log.warning(f"Failed to create Chrome driver: {e}")

    def _load_thumbnails(self, driver):
        def get_thumbnails():
            try:
                # updated = czzyk XOEbc
                thumbnails = driver.find_elements(By.XPATH, "//div[contains(@class, 'czzyk') and contains(@class, 'XOEbc')]")
                return thumbnails
            except Exception as e:
                log.error(f"Error while fetching image containers: {e}")
            return []
            
        thumbnails = get_thumbnails()

        max_scrolls = 5
        scroll_count = 0
        while len(thumbnails) < self.__image_limit and scroll_count < max_scrolls:
            driver.execute_script("window.scrollTo(0,document.body.scrollHeight)")
            time.sleep(2)
            thumbnails = get_thumbnails()
            scroll_count += 1
            try:
                # Check for "Search more" buttons or end of page
                # Simplified check for automation safety
                pass
            except:
                break

        driver.execute_script("window.scrollTo(0,0)")
        time.sleep(1)
        return thumbnails

    def _get_images(self, driver):
        try:
            driver.get(self.__url)
            thumbnails = self._load_thumbnails(driver)
            
            wait = WebDriverWait(driver, 5)
            
            while len(self.__images) < self.__image_limit:   
                self.__shared_index_lock.acquire()
                index = self.__shared_index
                self.__shared_index += 1
                self.__shared_index_lock.release()
                
                if index >= len(thumbnails) or index >= self.__image_limit:
                    break
                    
                try:
                    thumbnails[index].click()
                    time.sleep(1)
                    # updated = sFlh5c FyHeAf iPVvYb
                    wait.until(EC.visibility_of_element_located((By.XPATH, """//img[contains(@class, 'sFlh5c') and contains(@class, 'FyHeAf')]""")))
                    img_window = driver.find_element(By.XPATH, """//img[contains(@class, 'sFlh5c') and contains(@class, 'FyHeAf')]""")
                    link = img_window.get_attribute('src')
                    if link and link.startswith('http'):
                        self.__images.add(link)
                except Exception as e:
                    continue
        except Exception as e:
            log.error(f"Error in _get_images: {e}")

    @staticmethod
    def create_url(search_query):
        parsed_query = parse.urlencode({'q': search_query})
        url = f"https://www.google.com/search?{parsed_query}&source=lnms&tbm=isch&sa=X"
        return url

    def scrape(self, query, count):
        self.__threads_pool = []
        self.__shared_index = 0
        self.__shared_index_lock = Lock()
        self.__images = set()

        self.__url = self.create_url(query)
        self.__image_limit = count
        
        self._initialize_scraper()
        if not self.__drivers:
            return set()
            
        self._create_threads()
        self._destroy_threads()
        
        results = list(self.__images)
        self._cleanup()
        return results
